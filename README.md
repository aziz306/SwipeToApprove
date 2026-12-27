# Swipe to Approve

Your Business Central approval requests as a deck of cards.

<a href="https://www.youtube.com/watch?v=UnwjI-GBjD8"><img src="docs/video.jpg" width="820" alt="Video: what if approvals worked like a dating app? Business Central loves the swipe"></a>

[Watch the video on YouTube](https://www.youtube.com/watch?v=UnwjI-GBjD8) (1:38) or [download the extension](https://github.com/aziz306/SwipeToApprove/releases/latest).

| Gesture | Key | Decision |
|---|---|---|
| Swipe right | → | Approve |
| Swipe left | ← | Reject |
| Swipe up | ↑ | Delegate |

<p>
  <img src="docs/deck.png" width="200" alt="Card with a purchase order to approve">
  <img src="docs/swipe.png" width="200" alt="Card being swiped to the right, stamped Approve">
  <img src="docs/reason.png" width="200" alt="Question that asks why the purchase order is rejected">
  <img src="docs/undo.png" width="200" alt="Next card, with a bar to undo the last approval">
</p>

New here? Read the [user guide](docs/USER-GUIDE.md).

## Try it without Business Central

Open [demo/index.html](demo/index.html) in a browser. The data is fictional.

## Install

Requires Business Central 26 or later.

**Without VS Code:** download the ZIP from the [latest release](https://github.com/aziz306/SwipeToApprove/releases/latest) and unzip it. In Business Central, open **Extension Management**, choose **Upload Extension** and select the `.app` file. Then assign the **Swipe to Approve** permission set to your approvers.

**From the source code:**

1. Open the `SwipeToApprove` folder in VS Code with the AL Language extension.
2. Create your `launch.json`, then run **AL: Download symbols**.
3. If IDs 50200-50209 are taken in your environment, change `idRanges` in `app.json` and the object IDs.
4. Press F5, and assign the **Swipe to Approve** permission set to your approvers.

Open it by searching for **Swipe to Approve**, or with the **Swipe Mode** action on **Requests to Approve**. English and French are included.

## On your phone

It also works in the Business Central mobile app: search for **Swipe to Approve** and swipe with your finger. Tested on an iPhone.

<p>
  <img src="docs/guide/phone-card.png" width="200" alt="Card with a purchase order in the Business Central app on an iPhone">
  <img src="docs/guide/phone-reason.png" width="200" alt="Question that asks for a rejection reason, on an iPhone">
  <img src="docs/guide/phone-undo.png" width="200" alt="Rejected purchase order with the Undo bar at the bottom, on an iPhone">
</p>

## Good to know

- **It uses the standard approval engine.** Workflows, substitutes and permission checks behave as they do on Requests to Approve.
- **You have 4 seconds to undo.** Nothing is saved before that, or before your next swipe. If you leave the page during that time, your decision is saved.
- **Delegating needs a substitute.** In **Approval User Setup**, add the approver and fill in **Substitute**. If it is empty, Business Central uses the **Approver ID**, then the approval administrator. If there is nobody, the card comes back with a message.
- **Refused decisions come back.** If Business Central raises an error, the card returns to the deck with the message.
- **You only see your own requests**, even if you are an approval administrator.
- **Rejecting asks why.** Pick a reason, type your own, or leave it empty. The reason is saved as a standard approval comment, so the requester can read it: open the document, select **Approvals**, then **Comments**.
- **Sales and purchase documents show their three largest lines.** If a card is too short, the smallest lines are left out first.

## Reuse the deck

The `SwipeDeck` control add-in knows nothing about approvals: it receives cards as JSON and raises events. To swipe through something else, call `LoadCards` with your own cards:

```json
{
  "entryNo": 1,
  "title": "Purchase Order 106024",
  "headline": "Fabrikam Office Supplies",
  "amount": "12,480.00 EUR",
  "sender": "Marie Lambert",
  "dueDate": "12/22/26",
  "overdue": true,
  "changes": "",
  "commentCount": 1,
  "comments": [{ "author": "Marie Lambert", "text": "New desks for the Lyon office." }],
  "lineCount": 5,
  "lines": [{ "quantity": "12", "description": "Office chair, black", "amount": "3,480.00" }]
}
```

The deck asks for a reason only if `SetTexts` receives a `reasons` array.

Handle `DecisionMade`, then answer with `ConfirmDecision` or `RestoreCard`. `DecisionStarted` and `DecisionUndone` tell you which decision can still be undone, so that you can save it if the page closes early. The page [50200-SwipetoApprove.page.al](src/Specific/Pages/50200-SwipetoApprove.page.al) shows the full pattern.
