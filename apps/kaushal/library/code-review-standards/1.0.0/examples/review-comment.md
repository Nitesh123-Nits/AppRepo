**blocker:** `TransferService.java:58` reads the balance and then updates it in a second statement.

Two transfers of ₹800 from an account holding ₹1,000 can both read 1,000, both pass the check, and leave the account at -600.

Suggested fix: make the check part of the update, and treat zero updated rows as insufficient funds.

```sql
UPDATE account SET balance = balance - :amount
WHERE id = :id AND balance >= :amount
```

Please also add a test that runs two transfers at the same time and expects exactly one to succeed.
