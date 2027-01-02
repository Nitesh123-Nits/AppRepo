package com.example.jpa;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.LockModeType;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.QueryHint;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<OrderRepository.Order, Long> {

    /** Only the columns the list shows. No entity, no lazy loading. */
    record Summary(Long id, Status status, long totalMinor) {}

    @Query("""
            select new com.example.jpa.OrderRepository$Summary(o.id, o.status, o.totalMinor)
            from OrderEntity o where o.customerId = :customerId and o.id < :before order by o.id desc""")
    List<Summary> page(String customerId, long before, Limit limit);

    @Query("select o from OrderEntity o left join fetch o.lines where o.id = :id and o.customerId = :customerId")
    Optional<Order> findWithLines(long id, String customerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "2000"))
    @Query("select o from OrderEntity o where o.id = :id")
    Optional<Order> lock(long id);

    enum Status { PENDING, PAID, CANCELLED }

    @Entity(name = "OrderEntity")
    @Table(name = "orders")
    class Order {
        @Id @GeneratedValue(strategy = GenerationType.SEQUENCE) private Long id;
        @Version private long version;
        @Column(nullable = false, updatable = false) private String customerId;
        @Enumerated(EnumType.STRING) @Column(nullable = false) private Status status = Status.PENDING;
        private long totalMinor;
        @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
        private final List<Line> lines = new ArrayList<>();

        protected Order() {}
        public Order(String customerId) { this.customerId = customerId; }

        /** Keeps both sides of the association and the total in step. */
        public void add(String sku, int quantity, long priceMinor) {
            lines.add(new Line(this, sku, quantity));
            totalMinor = Math.addExact(totalMinor, Math.multiplyExact(priceMinor, quantity));
        }

        public void cancel() {
            if (status == Status.PAID) throw new IllegalStateException("A paid order must be refunded");
            status = Status.CANCELLED;
        }
    }

    @Entity(name = "OrderLineEntity")
    @Table(name = "order_line")
    class Line {
        @Id @GeneratedValue(strategy = GenerationType.SEQUENCE) private Long id;
        @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "order_id") private Order order;
        private String sku;
        private int quantity;

        protected Line() {}
        Line(Order order, String sku, int quantity) { this.order = order; this.sku = sku; this.quantity = quantity; }
    }
}
