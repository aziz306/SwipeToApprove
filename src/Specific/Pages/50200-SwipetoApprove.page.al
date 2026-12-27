namespace SwipeToApprove;

using System.Automation;

page 50200 "Swipe to Approve"
{
    // 27/12/2026 SAZ: the mobile app refuses to open pages of type UserControlHost, and approvers need their phone.
    PageType = Card;
    ApplicationArea = All;
    UsageCategory = Tasks;
    Caption = 'Swipe to Approve';

    layout
    {
        area(Content)
        {
            usercontrol(Deck; SwipeDeck)
            {
                ApplicationArea = All;

                trigger ControlReady()
                begin
                    CurrPage.Deck.SetTexts(approvalDeck.GetTexts());
                    LoadDeck();
                end;

                // 27/12/2026 SAZ: begin - a decision was lost when the user left the page before the undo delay was over.
                trigger DecisionStarted(entryNo: Integer; decision: Text; reason: Text)
                begin
                    pendingEntryNo := entryNo;
                    pendingDecision := decision;
                    pendingReason := reason;
                end;

                trigger DecisionUndone(entryNo: Integer)
                begin
                    ClearPendingDecision(entryNo);
                end;
                // 27/12/2026 SAZ: end

                // 27/12/2026 SAZ: the reason of a rejection is passed on, so that the requester can read it.
                trigger DecisionMade(entryNo: Integer; decision: Text; reason: Text)
                begin
                    ProcessDecision(entryNo, decision, reason);
                end;

                trigger OpenRecordRequested(entryNo: Integer)
                begin
                    approvalDeck.OpenRecord(entryNo);
                end;

                trigger RefreshRequested()
                begin
                    LoadDeck();
                end;
            }
        }
    }

    // 27/12/2026 SAZ: a decision was lost when the user left the page before the undo delay was over.
    trigger OnClosePage()
    begin
        if pendingEntryNo = 0 then
            exit;

        if not ApplyDecision(pendingEntryNo, pendingDecision, pendingReason) then
            Message(lastDecisionNotSavedMsg, GetLastErrorText());
    end;

    var
        approvalDeck: Codeunit "Approval Deck";
        pendingEntryNo: Integer;
        pendingDecision: Text;
        pendingReason: Text;
        lastDecisionNotSavedMsg: Label 'Your last decision was not saved: %1', Comment = '%1 = error message';

    local procedure LoadDeck()
    var
        cards: JsonArray;
        totalCount: Integer;
    begin
        cards := approvalDeck.GetCards(totalCount);
        CurrPage.Deck.LoadCards(cards, totalCount);
    end;

    local procedure ProcessDecision(entryNo: Integer; decision: Text; reason: Text)
    begin
        ClearPendingDecision(entryNo);

        // The error must reach the card: a standard error dialog would leave the swiped card out of the deck.
        if ApplyDecision(entryNo, decision, reason) then
            CurrPage.Deck.ConfirmDecision(entryNo)
        else
            CurrPage.Deck.RestoreCard(entryNo, GetLastErrorText());
    end;

    local procedure ApplyDecision(entryNo: Integer; decision: Text; reason: Text): Boolean
    var
        approvalEntry: Record "Approval Entry";
        approvalDecision: Codeunit "Approval Decision";
    begin
        approvalEntry."Entry No." := entryNo;
        approvalDecision.SetDecision(decision, reason);
        ClearLastError();
        exit(approvalDecision.Run(approvalEntry));
    end;

    local procedure ClearPendingDecision(entryNo: Integer)
    begin
        // The next card may have been swiped in the meantime: its decision must stay.
        if pendingEntryNo = entryNo then
            pendingEntryNo := 0;
    end;
}
