package com.example.shop;

/** A request that the shop refuses. Nothing was changed. */
public class ShopException extends RuntimeException {

    public enum Reason {
        OUT_OF_STOCK, UNKNOWN_SKU, PRICE_CHANGED, COUPON_NOT_APPLICABLE, CHECKOUT_ID_REUSED,
        ORDER_NOT_FOUND, NOT_RETURNABLE, REQUEST_ID_REUSED
    }

    private final Reason reason;

    public ShopException(Reason reason, String message) {
        super(message);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
