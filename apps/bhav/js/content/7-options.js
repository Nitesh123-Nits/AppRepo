BH.track({ id: "options", title: "Options", blurb: "Calls, puts, Greeks, the option chain and the main strategies.", art: "options" }, String.raw`
=== optreal | Read this first: who wins in options | In 2025-26, about 88% of individual F&O traders lost money, after all costs.
@loss_fo

SEBI's study of 2025-26 found:

- **87.7%** of individual traders in futures and options lost money.
- Together they lost about **₹91,685 crore**, or around ₹1.17 lakh each on average.
- Options caused about **92%** of those losses.
- Of people who had lost two years running and kept going, about **90% lost again**.
- Around 97% traded mainly by **buying** options.

Trading firms and foreign funds, with faster systems and better pricing, were on the other side.

## Why options are still worth learning
They are the only tool that lets you cap a loss in advance, earn from shares you already hold, or insure a portfolio. Those are good uses. Buying a ₹5 option on expiry afternoon is a lottery ticket.

## Before your first trade
1. Finish this track, especially time decay and volatility.
2. Paper trade for two months.
3. Use only money whose complete loss would not change your life.

! Nobody can offer "guaranteed" returns from options. Telegram channels that do are illegal, and their profit screenshots are easy to fake.

=== call | Call options | The right, but not the duty, to buy at a fixed price until a date.
Think of a token payment on a flat. You pay ₹2 lakh to lock the price at ₹80 lakh for three months. If prices jump to ₹95 lakh, you use the deal. If they fall, you walk away and lose only the token.

@pay_call

- **Strike:** the locked price.
- **Premium:** the token you pay. The seller keeps it whatever happens.
- **Expiry:** the last day of the right.

> Nifty is at 25,000. You buy the 25,000 call for ₹200. One lot costs 200 × {{lotNifty}} = ₹13,000, and that is the most you can lose. You need Nifty above **25,200** at expiry to profit. At 25,500 you make 300 × {{lotNifty}} = ₹19,500.

## The seller's side
@pay_scall

The seller collects ₹13,000 and hopes nothing happens. Their profit is capped and their loss is not. That is why sellers must deposit a large margin and buyers only pay the premium.

! The call buyer needs three things right: direction, size and **timing**. Nifty can rise 150 points and the buyer still loses.

=== put | Put options | The right to sell at a fixed price. It gains when the market falls.
A put is insurance. You pay a premium, and if the price crashes, you can still sell at the agreed price.

@pay_put

> Nifty is at 25,000. You buy the 25,000 put for ₹180. Cost: 180 × {{lotNifty}} = ₹11,700. Break-even is 25,000 − 180 = **24,820**. If Nifty ends at 24,500 you make 320 × {{lotNifty}} = ₹20,800.

## The seller's side
@pay_sput

A put seller is the insurance company: a steady small income and now and then a very large claim.

## The four basic positions
| Position | View | Most you can gain | Most you can lose |
| Buy call | Up strongly | Unlimited | Premium |
| Sell call | Flat or down | Premium | Unlimited |
| Buy put | Down strongly | Strike − premium | Premium |
| Sell put | Flat or up | Premium | Strike − premium |

Every strategy later in this track is built from these four.

=== money | Moneyness, intrinsic and time value | A premium has two parts: what it is worth now, and hope.
= Premium = Intrinsic value + Time value

**Intrinsic value** is what you would get by using the option today. **Time value** is what people pay for the chance that it improves. At expiry, time value is always zero.

@moneyness

| With Nifty at 25,000 | Call | Put |
| Strike 24,800 | In the money (ITM) | Out of the money (OTM) |
| Strike 25,000 | At the money (ATM) | At the money (ATM) |
| Strike 25,200 | Out of the money (OTM) | In the money (ITM) |

> The 24,800 call costs ₹320. Intrinsic value is 25,000 − 24,800 = ₹200. The other ₹120 is time value.

## Why cheap options are expensive
A far OTM call at ₹8 looks like a bargain. All ₹8 is hope. It needs a big move, soon, or it goes to zero. And it usually does.

! An OTM option is not "nearly free with huge upside". It is fairly priced for a small chance. Buying many of them means losing most of the time, by design.

=== delta | Delta: how much the option moves | For each ₹1 move in the underlying, delta is the change in premium.
@g_delta

Call delta runs from 0 to 1 and put delta from 0 to −1. An ATM option has a delta near 0.5.

> A call costs ₹200 with delta 0.5. Nifty rises 60 points. The premium rises about 30, to ₹230.

## Two handy meanings
- **Share equivalent:** a lot of {{lotNifty}} with delta 0.5 behaves like holding 32.5 units.
- **Rough odds:** a delta of 0.20 means very roughly a 20% chance of finishing in the money.

## Gamma: delta's speed
**Gamma** is how fast delta itself changes. It is largest for ATM options close to expiry.

@g_gamma

On expiry day, a 50-point move can swing an ATM option's delta from 0.3 to 0.8 in minutes. Buyers love it. For sellers it is the main danger, and the reason small "safe" profits end in one enormous loss.

=== theta | Theta: the cost of waiting | Every day an option loses a little time value, and faster near the end.
@g_theta

Theta is the value lost per day, all else unchanged. It works against buyers and for sellers.

> An ATM call costs ₹200 with nine days left and a theta near −12. If Nifty goes nowhere for three days, the premium falls to about ₹160. You were not wrong about direction. Nothing happened, and you still lost about a fifth.

## The curve steepens
An ATM option loses time value roughly with the square root of the time left. With 30 days to go decay is mild. In the last week it is brutal.

## What to do about it
- **Buyers:** buy more time than you think you need, and do not hold weekly options through dull days.
- **Sellers:** decay is your income, but you are paid because you carry the risk of a big move.

! Time decay includes weekends. Sellers know it too, so part of the weekend's decay is usually taken out of the price before Friday's close.

=== iv | Volatility, IV and vega | Options get dearer when people expect big moves. You can be right and still lose if that fear fades.
**Implied volatility (IV)** is the size of move built into the premium, given as a yearly percentage. **Vega** is how much the premium changes for each 1 point of IV.

@g_iv

## IV crush
@iv_crush

Before results, a budget or an election, IV climbs. Once the news is out, uncertainty disappears and IV collapses.

> A share is at ₹1,000 before results. You buy an ATM call with two weeks left for ₹44. Results are good and the share opens at ₹1,020. But IV drops from 55% to 30%, and your call is worth about ₹35. The direction was right, and you lost money.

## Is IV high or low?
Compare it with the same share's own past year. **IV rank** does that on a scale of 0 to 100. High IV favours selling structures with limited risk. Low IV favours buying.

## India VIX
It is the IV of Nifty options for the next 30 days. 12 is calm, 20 is nervous and above 30 is fear. It usually rises when the market falls.

= Expected 30-day move ≈ Nifty × VIX ÷ 100 × √(30 ÷ 365)

> Nifty 25,000 and VIX 14: about 25,000 × 0.14 × 0.287 ≈ **±1,000 points** in a month, about two times in three.

=== chain | Reading an option chain | Strikes down the middle, calls on the left, puts on the right.
@scr_chain

## What the columns say
- **LTP:** the last traded premium.
- **OI:** contracts open at that strike. Big numbers mark levels people care about.
- **Change in OI:** what was added or closed today.
- **IV:** implied volatility of that strike.

Shaded cells are in the money.

## The common reading
Option sellers tend to have deep pockets. So the strike with the **highest call OI** is treated as resistance, and the one with the **highest put OI** as support. In the example, that gives a range of 24,800 to 25,200.

= Put-call ratio (PCR) = Total put OI ÷ Total call OI

A PCR around 1 is neutral. Very high or very low readings show crowding and are sometimes read the opposite way.

**Max pain** is the strike where option buyers as a group would lose most. Price sometimes drifts towards it near expiry. Evidence for it is weak.

! OI is a picture of the past few hours, not a wall. When a level breaks, the sellers there rush to cover, and the move through it is violent. Check the bid-ask spread as well, because far strikes can cost you 10% just to get in and out.

=== buysell | Buying or selling options | Buyers lose often and win big. Sellers win often and lose big. Neither is free money.
| | Buyer | Seller |
| Pays or receives | Pays premium | Receives premium |
| Money needed | Small | Large margin, often over ₹1 lakh a lot |
| Time decay | Against you | For you |
| Wins | Less often | More often |
| One bad day | Lose the premium | Can wipe out a year's gains |

@seller_curve

The seller's record looks like a staircase with a cliff. Twenty months of steady income can go in one gap opening.

## A fair middle: defined-risk spreads
Sell one option and buy a cheaper one further away. You give up some income and get a fixed worst case. Every sensible approach for a small account looks like this.

## If you buy
- Prefer ATM or slightly ITM over far OTM.
- Give yourself two to four weeks.
- Set an exit in advance, such as half the premium.

## If you sell
- Always hold the protective leg. Buy it **first** and close it **last**.
- Do not sell naked options into an event.

! "90% win rate" is easy to get by selling far OTM options. It says nothing about the size of the other 10%.

=== vertical | Vertical spreads | Buy one option and sell another. Cheaper than a single option, with both ends fixed.
## Bull call spread: moderately bullish
@st_bullcall

You buy the 25,000 call at ₹200 and sell the 25,300 call at ₹90. The sale pays for nearly half of the cost. In return you give up gains above 25,300.

## Bear put spread: moderately bearish
@st_bearput

The mirror image, using puts.

## Bull put spread: you think it will not fall much
@st_bullput

You **collect** ₹40 up front by selling the 24,700 put and buying the 24,500 put as protection. You keep it all if Nifty stays above 24,700. The maximum loss is four times the gain, so you need to be right more than 80% of the time to come out ahead.

## Which one?
| Your view | IV low | IV high |
| Up | Bull call spread | Bull put spread |
| Down | Bear put spread | Bear call spread |

Build and change these in the [payoff builder](#tool/payoff).

=== straddle | Straddles and strangles | A bet on the size of the move, not its direction.
## Long straddle
@st_straddle

Buy the ATM call and put together. You profit if Nifty moves more than ₹380 either way by expiry. You need a surprise larger than the one already in the price.

## Long strangle
@st_strangle

Buy an OTM call and an OTM put. Cheaper, but it needs an even bigger move.

## Short straddle
@st_sstraddle

Sell both and you win if nothing happens. It is popular and dangerous: limited income, unlimited loss on both sides.

! Buying a straddle the day before results feels clever. IV is already high, so the crush often eats the move. Compare the straddle's price with how far the share actually moved after its last eight results.

=== condor | Iron condor and butterfly | For a market that stays in a range, with the worst case fixed.
## Iron condor
@st_condor

Sell an OTM put and an OTM call, and buy a further one on each side as protection. You keep the credit if Nifty stays between the sold strikes.

> Credit ₹85, wings 200 points wide. Maximum loss = 200 − 85 = ₹115 a unit. You need it to work out more than about 58% of the time just to break even, before costs.

## Long butterfly
@st_fly

Cheap, with a large payoff if Nifty finishes very near the middle strike. That is rare. Think of it as a small ticket with decent odds.

## Managing them
- Close at about half of the maximum profit. The last half takes longest and carries the most risk.
- Exit if price touches a sold strike. Do not wait for a return.
- Four legs mean four sets of charges and four spreads to cross. On small credits, costs can take a fifth of the profit.

=== hedges | Options as insurance and income | The two strategies an investor can actually use.
## Protective put
@st_protput

You own the share at ₹1,000 and buy the ₹960 put for ₹12. However far it falls, you can sell at ₹960. Your worst case is a loss of ₹52, and the upside stays open.

Insuring every month is expensive, often 10% or more a year. Use it for specific risks.

## Covered call
@st_covered

You own the share and sell the ₹1,040 call for ₹15. If it stays below ₹1,040 you keep ₹15 as income. If it jumps to ₹1,200, you still receive only ₹1,040 + 15.

- Good when you would be happy to sell at that price anyway.
- It lowers your cost slightly. It does **not** protect you from a big fall.

## Collar
Do both at once. The call you sell pays for the put you buy. You have a floor and a ceiling at almost no cost.

! Stock options need the full lot, so a covered call requires owning 300, 500 or more shares of one company. They are also physically settled: if the call ends in the money, your shares go.

=== expiry | Expiry and settlement | Know the day, the price used and what happens if you do nothing.
@expiry_week

| Contract | Weekly expiry | Monthly expiry |
| Nifty | Tuesday | Last Tuesday |
| Bank Nifty, Fin Nifty, stock options | None | Last Tuesday |
| Sensex (BSE) | Thursday | Last Thursday |

If that day is a holiday, expiry moves to the previous trading day. For example, January 2027 monthly contracts expire on Monday the 25th.

## How you are settled
- Indian options are **European**: they are exercised only at expiry. You can sell them at any time before that.
- **Index options** settle in cash. The final value is the index averaged over the last 30 minutes of normal trading.
- **Stock options** in the money settle in real shares.
- OTM options expire worthless. No action is needed.

## Expiry-day behaviour
SEBI data shows more than half of index option turnover happens on expiry day. Gamma is extreme, and an option can go from ₹5 to ₹60 to zero within an hour. An extra 2% margin applies to short index options that day.

! An in-the-money stock option left to expire means you must find the full contract value. A ₹5,000 premium can become a ₹7 lakh obligation. Close stock options before expiry week ends.
`);
