"""Builds models/*.onnx from the official Real-ESRGAN weights (BSD-3-Clause). No PyTorch needed.

    pip install onnx onnxruntime numpy
    python3 apps/nikhar/tools/convert.py

The network is SRVGGNetCompact: 34 small convolutions, then a pixel shuffle, added to a nearest-neighbour enlargement.
Weights are stored as 16-bit floats and widened when the model loads, so files are half the size and run everywhere.
"""
import collections, hashlib, io, pathlib, pickle, urllib.request, zipfile
import numpy as np, onnx
from onnx import TensorProto as T, helper as h, numpy_helper as nh

BASE = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/"
STRONG = ("realesr-general-x4v3.pth", "8dc7edb9ac80ccdc30c3a5dca6616509367f05fbc184ad95b731f05bece96292")
GENTLE = ("realesr-general-wdn-x4v3.pth", "1641f8c4464b9f097c9fdda5589273713f67cf59f3d909e0bd688f0cee269dca")
OUT = pathlib.Path(__file__).resolve().parent.parent / "models"


class Weights(pickle.Unpickler):
    """Reads tensors only: any other class in the file is refused."""
    def __init__(self, z):
        self.z, self.root = z, next(n for n in z.namelist() if n.endswith("data.pkl"))[:-8]
        super().__init__(io.BytesIO(z.read(self.root + "data.pkl")))
    def find_class(self, module, name):
        if (module, name) == ("collections", "OrderedDict"): return collections.OrderedDict
        if (module, name) == ("torch", "FloatStorage"): return np.float32
        if (module, name) == ("torch._utils", "_rebuild_tensor_v2"):
            def build(data, offset, size, stride, *_):
                n = int(np.prod(size))
                assert list(stride) == [int(np.prod(size[i + 1:])) for i in range(len(size))]
                return data[offset:offset + n].reshape(size)
            return build
        raise pickle.UnpicklingError(f"{module}.{name} is not allowed")
    def persistent_load(self, pid):
        return np.frombuffer(self.z.read(f"{self.root}data/{pid[2]}"), pid[1])


def load(name, sha):
    data = urllib.request.urlopen(BASE + name).read()
    assert hashlib.sha256(data).hexdigest() == sha, f"{name} changed"
    d = Weights(zipfile.ZipFile(io.BytesIO(data))).load()
    return d.get("params", d)


def export(params, path):
    nodes, init = [], []
    def weight(name, a):
        init.append(nh.from_array(a.astype(np.float16), name + "_h"))
        nodes.append(h.make_node("Cast", [name + "_h"], [name], to=T.FLOAT))
        return name
    last = max(int(k.split(".")[1]) for k in params)
    x = "image"
    for i in range(last + 1):
        w = params[f"body.{i}.weight"]
        if w.ndim == 4:
            nodes.append(h.make_node("Conv", [x, weight(f"w{i}", w), weight(f"b{i}", params[f"body.{i}.bias"])], [f"c{i}"], kernel_shape=[3, 3], pads=[1, 1, 1, 1]))
            x = f"c{i}"
        else:
            nodes.append(h.make_node("PRelu", [x, weight(f"p{i}", w.reshape(-1, 1, 1))], [f"r{i}"]))
            x = f"r{i}"
    init.append(nh.from_array(np.repeat(np.arange(3), 16).astype(np.int64), "each16"))
    init.append(nh.from_array(np.float32(0), "zero")); init.append(nh.from_array(np.float32(1), "one"))
    nodes += [h.make_node("Gather", ["image", "each16"], ["near"], axis=1),
              h.make_node("Add", [x, "near"], ["sum"]),
              h.make_node("DepthToSpace", ["sum"], ["big"], blocksize=4, mode="CRD"),
              h.make_node("Clip", ["big", "zero", "one"], ["enhanced"])]
    g = h.make_graph(nodes, "nikhar", [h.make_tensor_value_info("image", T.FLOAT, [1, 3, "h", "w"])], [h.make_tensor_value_info("enhanced", T.FLOAT, [1, 3, "h4", "w4"])], init)
    m = h.make_model(g, opset_imports=[h.make_opsetid("", 17)], ir_version=8, producer_name="nikhar")
    onnx.checker.check_model(m, full_check=True)
    path.write_bytes(m.SerializeToString())
    print(path.name, path.stat().st_size, "bytes")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    strong, gentle = load(*STRONG), load(*GENTLE)
    export(strong, OUT / "strong.onnx")
    # Real-ESRGAN's own "denoise strength 0.5": the average of the two networks' weights
    export({k: (strong[k] + gentle[k]) / 2 for k in strong}, OUT / "natural.onnx")
