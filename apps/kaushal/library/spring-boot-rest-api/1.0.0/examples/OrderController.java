package com.example.restapi;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/v1/orders")
public class OrderController {
    public record Line(@NotBlank @Size(max = 64) String sku, @Min(1) @Max(99) int quantity) {}
    public record PlaceOrderRequest(@NotEmpty @Size(max = 50) List<@Valid Line> lines) {}
    public record OrderResponse(String id, String status, long totalMinor, String currency, Instant placedAt) {}
    public record PageResponse<T>(List<T> items, String nextCursor) {}

    /** The customer is always passed in, so the query can filter on ownership. */
    public interface OrderService {
        OrderResponse place(String customerId, String idempotencyKey, PlaceOrderRequest request);
        OrderResponse get(String customerId, String orderId);
        PageResponse<OrderResponse> list(String customerId, String cursor, int limit);
    }

    private final OrderService orders;

    public OrderController(OrderService orders) { this.orders = orders; }

    @PostMapping
    ResponseEntity<OrderResponse> place(@AuthenticationPrincipal Jwt caller,
                                        @RequestHeader("Idempotency-Key") @Size(min = 16, max = 64) String key,
                                        @Valid @RequestBody PlaceOrderRequest request) {
        OrderResponse order = orders.place(caller.getSubject(), key, request);
        return ResponseEntity.created(URI.create("/v1/orders/" + order.id())).body(order);
    }

    @GetMapping("/{id}")
    OrderResponse get(@AuthenticationPrincipal Jwt caller, @PathVariable String id) {
        return orders.get(caller.getSubject(), id);
    }

    @GetMapping
    PageResponse<OrderResponse> list(@AuthenticationPrincipal Jwt caller,
                                     @RequestParam(required = false) @Size(max = 200) String cursor,
                                     @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit) {
        return orders.list(caller.getSubject(), cursor, limit);
    }
}
