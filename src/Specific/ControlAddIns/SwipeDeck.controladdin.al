namespace SwipeToApprove;

/// <summary>
/// Deck of cards that the user swipes right, left or up.
/// It knows nothing about approvals tables: it receives JSON and raises events.
/// </summary>
controladdin SwipeDeck
{
    RequestedHeight = 620;
    MinimumHeight = 460;
    MinimumWidth = 280;
    VerticalStretch = true;
    // 26/12/2026 SAZ: the decision buttons were cut off in windows with less than the requested height.
    VerticalShrink = true;
    HorizontalStretch = true;
    HorizontalShrink = true;

    Scripts = 'src/Specific/ControlAddIns/SwipeDeck/swipeDeck.js';
    StartupScript = 'src/Specific/ControlAddIns/SwipeDeck/startup.js';
    StyleSheets = 'src/Specific/ControlAddIns/SwipeDeck/swipeDeck.css';

    /// <summary>Raised once the add-in is loaded and can receive data.</summary>
    event ControlReady();

    /// <summary>Raised as soon as a card is swiped, while the decision can still be undone. Apply the decision if the page closes before DecisionMade or DecisionUndone.</summary>
    /// <param name="entryNo">The entryNo of the swiped card.</param>
    /// <param name="decision">Approve, Reject or Delegate.</param>
    /// <param name="reason">Why the user rejects the card. Can be empty.</param>
    // 27/12/2026 SAZ: a decision was lost when the user left the page before the undo delay was over.
    event DecisionStarted(entryNo: Integer; decision: Text; reason: Text);

    /// <summary>Raised when the user takes back the decision announced by DecisionStarted.</summary>
    event DecisionUndone(entryNo: Integer);

    /// <summary>Raised when the undo delay of a swipe is over.</summary>
    /// <param name="entryNo">The entryNo of the swiped card.</param>
    /// <param name="decision">Approve, Reject or Delegate.</param>
    /// <param name="reason">Why the user rejects the card. Empty for the other decisions, or if the user gives no reason.</param>
    // 27/12/2026 SAZ: requesters could not see why their request was rejected.
    event DecisionMade(entryNo: Integer; decision: Text; reason: Text);

    /// <summary>Raised when the user wants to see the record behind a card.</summary>
    event OpenRecordRequested(entryNo: Integer);

    /// <summary>Raised when the deck needs to be loaded again.</summary>
    event RefreshRequested();

    /// <summary>Sets the translated texts of the user interface.</summary>
    /// <param name="texts">The texts, and the array "reasons" with the suggested rejection reasons. Without it, the deck does not ask for a reason.</param>
    procedure SetTexts(texts: JsonObject);

    /// <summary>Replaces the cards of the deck.</summary>
    /// <param name="cards">The cards to show, first card on top.</param>
    /// <param name="totalCount">The number of open requests, which can be higher than the number of cards.</param>
    procedure LoadCards(cards: JsonArray; totalCount: Integer);

    /// <summary>Tells the deck that a decision is saved.</summary>
    procedure ConfirmDecision(entryNo: Integer);

    /// <summary>Puts a card back in the deck because its decision could not be saved.</summary>
    procedure RestoreCard(entryNo: Integer; errorMessage: Text);
}
