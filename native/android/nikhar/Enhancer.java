package io.github.nitesh123nits.nikhar;

import android.content.res.AssetManager;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Collections;

import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtException;
import ai.onnxruntime.OrtSession;

/** Runs the 4x model on one tile at a time, on several cores. Not thread safe: the plugin calls it from one thread. */
final class Enhancer implements AutoCloseable {
    /** Same as PAD in js/core.js: context around each tile that is thrown away. */
    private static final int PAD = 16;
    private static final int SCALE = 4;

    private final AssetManager assets;
    private final int threads = Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() - 1));
    private OrtSession session;
    private String loaded;

    Enhancer(AssetManager assets) {
        this.assets = assets;
    }

    int threads() {
        return threads;
    }

    /**
     * @param rgb    tileWidth x tileHeight RGB bytes, including PAD on every side
     * @param shrink how far the 4x result is averaged down: 1, 2 or 4
     * @return RGB bytes of the tile without its padding, (width * 4 / shrink) x (height * 4 / shrink)
     */
    byte[] run(String model, byte[] rgb, int tileWidth, int tileHeight, int width, int height, int shrink)
            throws OrtException, IOException {
        if (rgb.length != tileWidth * tileHeight * 3 || width < 1 || height < 1
                || width + 2 * PAD > tileWidth || height + 2 * PAD > tileHeight
                || (shrink != 1 && shrink != 2 && shrink != 4)) {
            throw new IllegalArgumentException("Bad tile");
        }
        load(model);
        int plane = tileWidth * tileHeight;
        FloatBuffer input = ByteBuffer.allocateDirect(plane * 3 * Float.BYTES).order(ByteOrder.nativeOrder()).asFloatBuffer();
        for (int c = 0; c < 3; c++) {
            for (int i = 0; i < plane; i++) {
                input.put(c * plane + i, (rgb[i * 3 + c] & 0xff) / 255f);
            }
        }
        long[] shape = {1, 3, tileHeight, tileWidth};
        try (OnnxTensor tensor = OnnxTensor.createTensor(OrtEnvironment.getEnvironment(), input, shape);
             OrtSession.Result result = session.run(Collections.singletonMap("image", tensor))) {
            FloatBuffer output = ((OnnxTensor) result.get(0)).getFloatBuffer();
            return crop(output, tileWidth, tileHeight, width, height, shrink);
        }
    }

    private static byte[] crop(FloatBuffer output, int tileWidth, int tileHeight, int width, int height, int shrink) {
        int stride = tileWidth * SCALE;
        int plane = stride * tileHeight * SCALE;
        int outWidth = width * SCALE / shrink;
        int outHeight = height * SCALE / shrink;
        float weight = 255f / (shrink * shrink);
        byte[] rgb = new byte[outWidth * outHeight * 3];
        int o = 0;
        for (int y = 0; y < outHeight; y++) {
            for (int x = 0; x < outWidth; x++) {
                int at = (PAD * SCALE + y * shrink) * stride + PAD * SCALE + x * shrink;
                for (int c = 0; c < 3; c++) {
                    float sum = 0;
                    for (int j = 0; j < shrink; j++) {
                        for (int i = 0; i < shrink; i++) {
                            sum += output.get(c * plane + at + j * stride + i);
                        }
                    }
                    rgb[o++] = (byte) Math.max(0, Math.min(255, (int) (sum * weight + 0.5f)));
                }
            }
        }
        return rgb;
    }

    private void load(String model) throws OrtException, IOException {
        if (model.equals(loaded)) {
            return;
        }
        if (!model.equals("natural") && !model.equals("strong")) {
            throw new IllegalArgumentException("Unknown model");
        }
        close();
        try (OrtSession.SessionOptions options = new OrtSession.SessionOptions()) {
            options.setIntraOpNumThreads(threads);
            session = OrtEnvironment.getEnvironment().createSession(read("public/models/" + model + ".onnx"), options);
        }
        loaded = model;
    }

    private byte[] read(String path) throws IOException {
        try (InputStream in = assets.open(path)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[64 * 1024];
            for (int n; (n = in.read(buffer)) > 0; ) {
                out.write(buffer, 0, n);
            }
            return out.toByteArray();
        }
    }

    @Override
    public void close() throws OrtException {
        loaded = null;
        if (session != null) {
            session.close();
            session = null;
        }
    }
}
