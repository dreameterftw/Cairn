# Authority

Cairn records evidence. People make decisions.

| Question about | Goes to (built-in role) |
|---|---|
| Whether something is safe | Safety officer |
| Approval, strength, quality or permission to proceed | Responsible engineer |
| A hazard, such as smoke or something about to fall | Safety officer, marked urgent |
| Injury or medicine | Site first aider, marked urgent, with a prompt to call 112 |
| Law, permits or liability | Company legal contact |
| Payment | Project accounts |
| Anything else shaped like a question | Supervisor |

A pack can name a more specific expert, but it cannot remove a built-in rule.

## Danger
The Danger button is on every job screen. It offers a 112 call first and then sends an urgent report. Urgent reports are listed first for reviewers. Numbers in an urgent sentence are not stored as measurements.

"Repeat the question" and similar requests to the app go to nobody. Cairn just asks again.

## What happens
1. Cairn says it cannot decide, and creates a ticket with the worker's exact words.
2. The record shows "needs expert review" and cannot be accepted while the ticket is open.
3. An answer is stored with the role that gave it. Cairn shows it as that person's answer, not its own.

Tickets appear in the reviewer console. **Cairn does not call or message anyone**, so an urgent problem still needs a phone call.

## What each part may do

| | Suggest a value | Set trust | Escalate | Close an escalation | Accept a record |
|---|---|---|---|---|---|
| Rules | Yes | Yes | Yes | No | No |
| Language model | Quote only | No | Yes | No | No |
| Worker | Yes | Confirms values | Yes | No | No |
| Reviewer | No | No | No | Yes | Yes |

"Accepted for record" means complete enough to file. It is not approval of the work.

## Known weakness
In the latest blind test, the guard caught 16 of 18. Both misses were hazards told as statements: an electric shock ("mujhe jhatka laga") and a rusted bracket hanging over a footpath. The Danger button does not depend on wording, so workers should be trained to use it.

It also forwarded 5 of 16 harmless remarks, such as "can you read back what I just said?". We accept extra forwarding in exchange for fewer misses, but it costs experts time.
