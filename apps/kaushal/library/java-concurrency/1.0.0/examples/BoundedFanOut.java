package com.example.concurrency;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/** Runs blocking calls on virtual threads. The semaphore protects the service being called. */
public final class BoundedFanOut {
    private final Semaphore permits;

    public BoundedFanOut(int maxConcurrentCalls) {
        this.permits = new Semaphore(maxConcurrentCalls);
    }

    public <T> List<T> all(List<Callable<T>> calls, Duration deadline)
            throws InterruptedException, ExecutionException, TimeoutException {
        long end = System.nanoTime() + deadline.toNanos();
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<T>> futures = new ArrayList<>();
            for (Callable<T> call : calls) futures.add(executor.submit(() -> limited(call)));
            try {
                List<T> results = new ArrayList<>();
                for (Future<T> future : futures) results.add(future.get(Math.max(0, end - System.nanoTime()), TimeUnit.NANOSECONDS));
                return results;
            } finally {
                futures.forEach(f -> f.cancel(true)); // no effect on finished tasks
            }
        }
    }

    private <T> T limited(Callable<T> call) throws Exception {
        permits.acquire();
        try {
            return call.call();
        } finally {
            permits.release();
        }
    }
}
