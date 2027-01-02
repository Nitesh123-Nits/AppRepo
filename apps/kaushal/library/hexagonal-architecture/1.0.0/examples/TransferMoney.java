package com.example.hexagonal;

import java.util.Objects;

public final class TransferMoney {
    /** Output ports, in the words of this use case. */
    public interface Accounts { Account lockForUpdate(String id); void save(Account account); }
    public interface InTransaction { void run(Runnable work); }

    public record Command(String from, String to, long amountMinor) {
        public Command {
            if (amountMinor <= 0) throw new IllegalArgumentException("amount must be positive");
            if (Objects.equals(from, to)) throw new IllegalArgumentException("accounts must differ");
        }
    }

    public record Account(String id, long balanceMinor) {
        Account withdraw(long amount) {
            if (balanceMinor < amount) throw new InsufficientFunds(id);
            return new Account(id, balanceMinor - amount);
        }
        Account deposit(long amount) { return new Account(id, Math.addExact(balanceMinor, amount)); }
    }

    public static final class InsufficientFunds extends RuntimeException {
        InsufficientFunds(String accountId) { super("Insufficient funds in " + accountId); }
    }

    private final Accounts accounts;
    private final InTransaction transaction;

    public TransferMoney(Accounts accounts, InTransaction transaction) {
        this.accounts = accounts;
        this.transaction = transaction;
    }

    public void handle(Command command) {
        transaction.run(() -> {
            // Always lock in the same order, so two opposite transfers cannot deadlock.
            boolean fromFirst = command.from().compareTo(command.to()) < 0;
            Account first = accounts.lockForUpdate(fromFirst ? command.from() : command.to());
            Account second = accounts.lockForUpdate(fromFirst ? command.to() : command.from());
            accounts.save((fromFirst ? first : second).withdraw(command.amountMinor()));
            accounts.save((fromFirst ? second : first).deposit(command.amountMinor()));
        });
    }
}
