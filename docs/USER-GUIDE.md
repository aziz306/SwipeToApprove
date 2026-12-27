# Swipe to Approve: user guide

Handle your Business Central approval requests one card at a time. This guide is for approvers. The last section is for administrators.

- [Open your requests](#open-your-requests)
- [Read a card](#read-a-card)
- [Decide](#decide)
- [Give a reason when you reject](#give-a-reason-when-you-reject)
- [Undo a decision](#undo-a-decision)
- [Use it on your phone](#use-it-on-your-phone)
- [Check the document first](#check-the-document-first)
- [When a card comes back](#when-a-card-comes-back)
- [When you are done](#when-you-are-done)
- [Questions](#questions)
- [For administrators](#for-administrators)

The names, companies and amounts in the pictures are demo data.

## Open your requests

There are two ways:

- Search for **Swipe to Approve**.
- On the **Requests to Approve** page, select **Swipe Mode**. If you do not see it, open the **...** menu.

![Requests to Approve page with the Swipe Mode action in the menu](guide/open-swipe-mode.png)

Your requests open as a deck of cards. The request with the earliest due date is on top.

![Swipe to Approve page in Business Central, with the lines of the purchase order highlighted on the card](guide/deck-in-business-central.png)

## Read a card

<img src="guide/card.png" width="420" alt="Card with eight numbered areas">

| | What you see |
|---|---|
| 1 | How many requests are waiting for you |
| 2 | The document, the customer or vendor, and the amount. Requests without an amount, such as a customer card, do not show one. |
| 3 | Who is asking, and the due date. **Overdue** means that the date has passed. |
| 4 | The number of approval comments on the document, and the two latest ones with their authors. If a rejected document is sent again, you see why it was rejected. A small window can show only one comment. If someone asks to change a value, the card also shows the change. |
| 5 | For sales and purchase documents: the number of lines, and the three largest ones. A small window can show fewer. |
| 6 | **Open record** opens the full document |
| 7 | The three decisions |
| 8 | **Refresh** loads new requests |

## Decide

Drag the card with your mouse or your finger. A stamp shows the decision. Release the card when the stamp is fully visible. If you release it earlier, the card goes back to its place and nothing happens.

| Approve | Reject | Delegate |
|---|---|---|
| <img src="guide/approve.png" width="260" alt="Card dragged to the right with the Approve stamp"> | <img src="guide/reject.png" width="260" alt="Card dragged to the left with the Reject stamp"> | <img src="guide/delegate.png" width="260" alt="Card dragged up with the Delegate stamp"> |
| Swipe right | Swipe left | Swipe up |
| or press **→** | or press **←** | or press **↑** |

You can also use the three buttons under the card.

**Delegate** sends the request to the substitute that your administrator has set up for you.

## Give a reason when you reject

When you reject a request, the page asks why.

<img src="guide/reason.png" width="520" alt="Question with four numbered areas: suggested reasons, text field, Reject and Cancel">

| | What you can do |
|---|---|
| 1 | Select a suggested reason. The card is rejected at once. |
| 2 | Or type your own reason, up to 80 characters. |
| 3 | Select **Reject** to use the reason you typed. If the field is empty, the request is rejected without a reason. You can also press **←** again for this. |
| 4 | Select **Cancel**, or press **Esc**, to keep the request. |

You can still undo the rejection for 4 seconds. Then your reason is saved with the approval comments of the document. To read it, the requester opens the document, selects **Approvals**, then **Comments**.

![Approval Comments page with the reason Over budget](guide/reason-comment.png)

The requester can answer on the same page, then send the document again. The new card shows both comments, so you do not have to look for them.

<img src="guide/comments.png" width="420" alt="Card of a purchase order that was sent again, with the reason of the approver and the answer of the requester">

## Undo a decision

After each decision, a black bar appears at the top, or at the bottom of the card on a phone. You have **4 seconds** to select **Undo**, or press **Ctrl+Z**. The card comes back and nothing is saved.

<img src="guide/undo.png" width="420" alt="Black bar with the last decision and the Undo button">

The decision is saved sooner if you decide on the next card, select **Refresh**, or switch to another app or browser tab. After that, you cannot undo it here.

You do not have to wait: if you leave the page before the 4 seconds are over, your decision is saved. If Business Central refuses it, a message tells you why.

## Use it on your phone

In the Business Central mobile app, search for **Swipe to Approve**. The cards, the gestures and the three buttons are the same. The **Undo** bar appears at the bottom.

| Swipe the card | Give a reason | Undo |
|---|---|---|
| <img src="guide/phone-card.png" width="220" alt="Card with a purchase order in the Business Central app on an iPhone"> | <img src="guide/phone-reason.png" width="220" alt="Question that asks for a rejection reason, on an iPhone"> | <img src="guide/phone-undo.png" width="220" alt="Rejected purchase order with the Undo bar at the bottom, on an iPhone"> |

## Check the document first

Select **Open record** on the card. Business Central opens the document. Use the back arrow to return to your cards.

![Purchase order opened from a card](guide/open-record.png)

## When a card comes back

Business Central checks every decision. If it refuses one, the card returns to the deck and a red message explains why. The request has not changed.

<img src="guide/refused.png" width="420" alt="Red message that explains why a decision was not saved">

The returned card is placed second, so the card you are looking at does not move. Select **Dismiss** to close the message.

| Message | What to do |
|---|---|
| Delegation is not set up for you | Ask your administrator to add you to **Approval User Setup** with a substitute. |
| There is no substitute, direct approver, or approval administrator | Ask your administrator to fill in **Substitute** for you. |
| This approval request is no longer assigned to you | Someone has already moved the request. Select **Refresh**. |
| Business Central did not receive the decision | Check your connection, then decide again. |

## When you are done

When the deck is empty, you see a summary of your session.

<img src="guide/done.png" width="420" alt="All caught up, with the number of approved, rejected and delegated requests">

## Questions

**Is this a different approval process?**
No. Your decisions go through the standard Business Central approval process, with the same workflows and checks. You can switch between the cards and the **Requests to Approve** page at any time.

**Can I see the requests of other approvers?**
No. You only see the requests assigned to you, even if you are an approval administrator.

**The arrow keys do nothing. Why?**
Click once on the card, then try again.

**I have more than 25 requests. Where are the others?**
The page loads 25 cards at a time. The number at the top counts all your requests, and the next cards load when you finish the first ones.

**Which languages are available?**
English and French. The page uses your Business Central language.

## For administrators

1. Install the extension. See [Install](../README.md#install) in the README.
2. Assign the **Swipe to Approve** permission set to your approvers. They also need their usual permissions to approve requests.
3. Check that your approval workflows are enabled. The extension shows existing requests. It does not create workflows.
4. For delegation, open **Approval User Setup**, add each approver and fill in **Substitute**. If it is empty, Business Central uses the approver in **Approver ID**, then the approval administrator.

To try the cards without Business Central, open [demo/index.html](../demo/index.html) in a browser.
