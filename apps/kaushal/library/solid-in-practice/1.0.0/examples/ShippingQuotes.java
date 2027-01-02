package com.example.solid;

import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

public final class ShippingQuotes {
    public enum Method { STANDARD, EXPRESS }

    /** Owned by the code that needs quotes, in its own words. */
    public interface Quote {
        Method method();
        long priceMinorUnits(int weightGrams);
    }

    private final Map<Method, Quote> byMethod = new EnumMap<>(Method.class);

    public ShippingQuotes(List<Quote> quotes) {
        for (Quote quote : quotes)
            if (byMethod.put(quote.method(), quote) != null)
                throw new IllegalStateException("Two quotes for " + quote.method());
        List<Method> missing = Arrays.stream(Method.values()).filter(m -> !byMethod.containsKey(m)).toList();
        if (!missing.isEmpty()) throw new IllegalStateException("No quote for " + missing);
    }

    public long price(Method method, int weightGrams) {
        if (weightGrams <= 0) throw new IllegalArgumentException("weightGrams must be positive");
        return byMethod.get(method).priceMinorUnits(weightGrams);
    }
}
