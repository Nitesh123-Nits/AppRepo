package com.example.refactoring;

import java.util.Objects;
import java.util.function.Consumer;
import java.util.function.Function;

/** Returns the legacy answer and reports any difference. A failure in the candidate never reaches the caller. */
public final class ComparingCalculator<I, O> implements Function<I, O> {
    private final Function<I, O> legacy;
    private final Function<I, O> candidate;
    private final Consumer<String> report;

    public ComparingCalculator(Function<I, O> legacy, Function<I, O> candidate, Consumer<String> report) {
        this.legacy = legacy;
        this.candidate = candidate;
        this.report = report;
    }

    @Override
    public O apply(I input) {
        O expected = legacy.apply(input);
        try {
            O actual = candidate.apply(input);
            if (!Objects.equals(expected, actual)) report.accept("difference: legacy=" + expected + " candidate=" + actual);
        } catch (RuntimeException e) {
            report.accept("candidate failed: " + e.getClass().getSimpleName());
        }
        return expected;
    }
}
