package check;

import com.example.agents.AgentLoop;
import com.example.caching.ProductCache;
import com.example.cleancode.Coupon;
import com.example.concurrency.BoundedFanOut;
import com.example.ddd.PurchaseRequest;
import com.example.encryption.FieldCipher;
import com.example.errors.ApiExceptionHandler;
import com.example.feed.FeedMerge;
import com.example.hexagonal.TransferMoney;
import com.example.ledger.Money;
import com.example.llm.TicketTriage;
import com.example.modernjava.PaymentResult;
import com.example.observability.PaymentMetrics;
import com.example.payments.WebhookVerifier;
import com.example.refactoring.ComparingCalculator;
import com.example.resilience.RetryWithJitter;
import com.example.secureapi.OutboundUrlPolicy;
import com.example.solid.ShippingQuotes;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;

import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** People copy this code, so each example has to do what its skill says. */
class ExamplesTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2027-01-02T00:00:00Z"), ZoneOffset.UTC);

    @Test
    void couponRoundsDownAndExpires() {
        assertThat(new Coupon("A", 33, CLOCK.instant().plusSeconds(1)).discountMinorUnits(100, CLOCK)).isEqualTo(33);
        assertThat(new Coupon("A", 33, CLOCK.instant()).discountMinorUnits(100, CLOCK)).isZero();
        assertThatThrownBy(() -> new Coupon("A", 90, CLOCK.instant())).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aMissingShippingStrategyFailsAtStartup() {
        ShippingQuotes.Quote standard = new ShippingQuotes.Quote() {
            @Override public ShippingQuotes.Method method() { return ShippingQuotes.Method.STANDARD; }
            @Override public long priceMinorUnits(int weightGrams) { return 100; }
        };
        assertThatThrownBy(() -> new ShippingQuotes(List.of(standard))).hasMessageContaining("EXPRESS");
    }

    @Test
    void sealedResultsAndComparison() {
        assertThat(PaymentResult.nextStep(new PaymentResult.Unknown("k"))).contains("do not charge again");
        List<String> differences = new ArrayList<>();
        assertThat(new ComparingCalculator<Integer, Integer>(x -> x, x -> x + 1, differences::add).apply(1)).isEqualTo(1);
        assertThat(new ComparingCalculator<Integer, Integer>(x -> x, x -> { throw new IllegalStateException(); }, differences::add).apply(1)).isEqualTo(1);
        assertThat(differences).hasSize(2);
    }

    @Test
    void fanOutKeepsItsLimitAndItsDeadline() throws Exception {
        AtomicInteger running = new AtomicInteger(), most = new AtomicInteger();
        List<Callable<Integer>> calls = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            int n = i;
            calls.add(() -> {
                most.accumulateAndGet(running.incrementAndGet(), Math::max);
                Thread.sleep(10);
                running.decrementAndGet();
                return n;
            });
        }
        assertThat(new BoundedFanOut(3).all(calls, Duration.ofSeconds(5))).hasSize(20).startsWith(0, 1, 2);
        assertThat(most.get()).isLessThanOrEqualTo(3);
        long start = System.nanoTime();
        assertThatThrownBy(() -> new BoundedFanOut(1).all(List.of(() -> { Thread.sleep(60_000); return 1; }), Duration.ofMillis(100))).isInstanceOf(TimeoutException.class);
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(10));
    }

    @Test
    void retriesOnlyWhatMayPass() throws Exception {
        RetryWithJitter retry = new RetryWithJitter(3, Duration.ofMillis(1), Duration.ofMillis(5), e -> e instanceof java.io.IOException);
        AtomicInteger calls = new AtomicInteger();
        assertThat(retry.call(() -> { if (calls.incrementAndGet() < 3) throw new java.io.IOException(); return "ok"; }, Duration.ofSeconds(5))).isEqualTo("ok");
        calls.set(0);
        assertThatThrownBy(() -> retry.call(() -> { calls.incrementAndGet(); throw new IllegalArgumentException(); }, Duration.ofSeconds(5))).isInstanceOf(IllegalArgumentException.class);
        assertThat(calls.get()).isEqualTo(1);
    }

    @Test
    void transfersMoveMoneyOnce() {
        Map<String, TransferMoney.Account> store = new HashMap<>(Map.of("a", new TransferMoney.Account("a", 100), "b", new TransferMoney.Account("b", 0)));
        List<String> locks = new ArrayList<>();
        TransferMoney transfer = new TransferMoney(new TransferMoney.Accounts() {
            @Override public TransferMoney.Account lockForUpdate(String id) { locks.add(id); return store.get(id); }
            @Override public void save(TransferMoney.Account account) { store.put(account.id(), account); }
        }, Runnable::run);
        transfer.handle(new TransferMoney.Command("a", "b", 60));
        transfer.handle(new TransferMoney.Command("b", "a", 10));
        assertThat(store.get("a").balanceMinor()).isEqualTo(50);
        assertThat(store.get("b").balanceMinor()).isEqualTo(50);
        assertThat(locks).containsExactly("a", "b", "a", "b");
        assertThatThrownBy(() -> transfer.handle(new TransferMoney.Command("a", "b", 51))).isInstanceOf(TransferMoney.InsufficientFunds.class);
    }

    @Test
    void theAggregateProtectsItsInvariants() {
        PurchaseRequest request = new PurchaseRequest("1", "asha", 100);
        request.add(new PurchaseRequest.Item("desk", 90));
        assertThatThrownBy(() -> request.add(new PurchaseRequest.Item("lamp", 11))).hasMessage("Over budget");
        assertThatThrownBy(() -> request.approveBy("asha")).hasMessageContaining("own request");
        assertThat(request.approveBy("ravi").totalMinor()).isEqualTo(90);
        assertThatThrownBy(() -> request.add(new PurchaseRequest.Item("pen", 1))).hasMessageContaining("cannot change");
    }

    @Test
    void moneyIsExact() {
        assertThat(Money.parse("100.00", "INR").split(3)).extracting(Money::minor).containsExactly(3334L, 3333L, 3333L);
        assertThat(Money.parse("5", "JPY").minor()).isEqualTo(5);
        assertThat(Money.parse("1.234", "KWD").minor()).isEqualTo(1234);
        assertThatThrownBy(() -> Money.parse("10.005", "INR")).isInstanceOf(ArithmeticException.class);
        assertThatThrownBy(() -> Money.parse("1", "INR").plus(Money.parse("1", "USD"))).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void ciphertextIsFreshBoundAndRotatable() throws Exception {
        KeyGenerator generator = KeyGenerator.getInstance("AES");
        generator.init(256);
        Map<String, SecretKey> keys = Map.of("old", generator.generateKey(), "new", generator.generateKey());
        FieldCipher before = new FieldCipher("old", keys::get), after = new FieldCipher("new", keys::get);
        String stored = before.encrypt("ABCDE1234F", "customer.pan:1");
        assertThat(stored).isNotEqualTo(before.encrypt("ABCDE1234F", "customer.pan:1"));
        assertThat(after.decrypt(stored, "customer.pan:1")).isEqualTo("ABCDE1234F");
        assertThatThrownBy(() -> after.decrypt(stored, "customer.pan:2")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void webhooksNeedAValidSignature() throws Exception {
        byte[] body = "{\"a\":1}".getBytes(StandardCharsets.UTF_8);
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("previous".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature = HexFormat.of().formatHex(mac.doFinal(body));
        WebhookVerifier verifier = new WebhookVerifier(List.of("current", "previous"));
        assertThat(verifier.isAuthentic(body, signature)).isTrue();
        assertThat(verifier.isAuthentic("{\"a\":2}".getBytes(StandardCharsets.UTF_8), signature)).isFalse();
        assertThat(verifier.isAuthentic(body, "zz")).isFalse();
        assertThat(verifier.isAuthentic(body, null)).isFalse();
    }

    @Test
    void outboundUrlsAreLimited() {
        OutboundUrlPolicy policy = new OutboundUrlPolicy(Set.of("localhost"));
        for (String url : List.of("http://localhost/", "https://localhost/", "https://evil.example/", "https://a@localhost/", "https://localhost:8443/", "file:///etc/passwd", "::"))
            assertThatThrownBy(() -> policy.requireAllowed(url)).as(url).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void feedsMergeWithoutRepeats() {
        FeedMerge.Page page = FeedMerge.merge(List.of(9L, 5L, 3L), List.of(List.of(8L, 5L), List.of(4L)), id -> id != 8, 3);
        assertThat(page.postIds()).containsExactly(9L, 5L, 4L);
        assertThat(page.nextCursor()).isEqualTo(4);
        assertThat(FeedMerge.merge(List.of(1L), List.of(), id -> true, 3).nextCursor()).isNull();
    }

    @Test
    void modelOutputIsCheckedAndRepairedOnce() {
        ArrayDeque<String> answers = new ArrayDeque<>(List.of("not json", "{\"queue\":\"billing\",\"priority\":1,\"reason\":\"x\"}"));
        assertThat(new TicketTriage((prompt, input) -> answers.poll()).triage("t").queue()).isEqualTo("billing");
        for (String bad : List.of("null", "{}", "{\"queue\":\"root\",\"priority\":1}", "{\"queue\":\"billing\",\"priority\":9}"))
            assertThat(new TicketTriage((prompt, input) -> bad).triage("t").queue()).as(bad).isEqualTo("manual-review");
    }

    @Test
    void agentsStopAndAskBeforeIrreversibleSteps() {
        List<String> ran = new ArrayList<>();
        AgentLoop.Tool refund = new AgentLoop.Tool() {
            @Override public AgentLoop.Risk risk() { return AgentLoop.Risk.IRREVERSIBLE; }
            @Override public String run(String argumentsJson) { ran.add(argumentsJson); return "done"; }
        };
        AgentLoop stuck = new AgentLoop(history -> new AgentLoop.ToolCall("refund", "{}"), Map.of("refund", refund), call -> false, CLOCK);
        assertThat(stuck.run("x", 50, Duration.ofMinutes(1)).detail()).contains("repeated");
        assertThat(ran).isEmpty();
        AtomicInteger n = new AtomicInteger();
        AgentLoop endless = new AgentLoop(history -> new AgentLoop.ToolCall("refund", "{\"n\":" + n.incrementAndGet() + "}"), Map.of("refund", refund), call -> true, CLOCK);
        assertThat(endless.run("x", 5, Duration.ofMinutes(1)).detail()).isEqualTo("step limit");
        assertThat(ran).hasSize(5);
    }

    @Test
    void metricsRecordUnknownWhenTheCallThrows() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        assertThatThrownBy(() -> new PaymentMetrics(registry).record("x", () -> { throw new IllegalStateException(); })).isInstanceOf(IllegalStateException.class);
        assertThat(registry.get("payment.duration").tag("result", "unknown").timer().count()).isEqualTo(1);
    }

    @Test
    void theCacheFallsThroughWhenRedisIsDown() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        when(redis.opsForValue()).thenThrow(new RedisConnectionFailureException("down"));
        assertThat(new ProductCache(redis).get("t", "1", id -> Optional.of("desk"))).contains("desk");
    }

    @Test
    void applicationErrorsCarryTheirCause() {
        Exception cause = new IllegalStateException("db");
        assertThat(new ApiExceptionHandler.AppException(org.springframework.http.HttpStatus.CONFLICT, "X", "safe", cause)).hasCause(cause).hasMessage("safe");
    }
}
