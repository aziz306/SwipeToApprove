namespace SwipeToApprove;

using Microsoft.Finance.GeneralLedger.Setup;
using Microsoft.Purchases.Document;
using Microsoft.Sales.Document;
using System.Automation;
using System.Security.AccessControl;

/// <summary>
/// Builds the cards and the texts shown by the SwipeDeck control add-in.
/// </summary>
codeunit 50200 "Approval Deck"
{
    var
        approveTxt: Label 'Approve';
        rejectTxt: Label 'Reject';
        delegateTxt: Label 'Delegate';
        undoTxt: Label 'Undo';
        openTxt: Label 'Open record';
        refreshTxt: Label 'Refresh';
        dismissTxt: Label 'Dismiss';
        remainingTxt: Label '%1 to approve', Comment = '%1 = number of open requests. Replaced by the control add-in.';
        approvedTxt: Label '%1 approved', Comment = '%1 = title of the request. Replaced by the control add-in.';
        rejectedTxt: Label '%1 rejected', Comment = '%1 = title of the request. Replaced by the control add-in.';
        delegatedTxt: Label '%1 delegated', Comment = '%1 = title of the request. Replaced by the control add-in.';
        notSavedTxt: Label '%1 was not saved: %2', Comment = '%1 = title of the request, %2 = error message. Replaced by the control add-in.';
        connectionTxt: Label 'Business Central did not receive the decision. Try again.';
        requestedByTxt: Label 'Requested by';
        dueTxt: Label 'Due';
        overdueTxt: Label 'Overdue';
        changesTxt: Label 'Changes';
        commentsTxt: Label 'Comments (%1)', Comment = '%1 = number of comments of the document. Replaced by the control add-in.';
        // 27/12/2026 SAZ: begin - document lines and rejection reason
        linesTxt: Label 'Lines (%1)', Comment = '%1 = number of lines of the document. Replaced by the control add-in.';
        askReasonTxt: Label 'Why reject %1?', Comment = '%1 = title of the request. Replaced by the control add-in.';
        otherReasonTxt: Label 'Another reason (optional)';
        cancelTxt: Label 'Cancel';
        overBudgetTxt: Label 'Over budget';
        missingDocumentTxt: Label 'Missing document';
        incorrectDetailsTxt: Label 'Incorrect details';
        // 27/12/2026 SAZ: end
        emptyTitleTxt: Label 'All caught up';
        emptyTextTxt: Label 'You have no approval requests waiting.';
        summaryTxt: Label 'This session: %1 approved, %2 rejected, %3 delegated', Comment = '%1, %2, %3 = numbers of requests. Replaced by the control add-in.';

    /// <summary>Returns the first open approval requests of the current user as cards, most urgent first.</summary>
    /// <param name="totalCount">Returns the number of open requests, including those without a card.</param>
    procedure GetCards(var totalCount: Integer) cards: JsonArray
    var
        approvalEntry: Record "Approval Entry";
    begin
        approvalEntry.SetCurrentKey("Approver ID", Status, "Due Date", "Date-Time Sent for Approval");
        approvalEntry.SetRange("Approver ID", UserId());
        approvalEntry.SetRange(Status, approvalEntry.Status::Open);
        totalCount := approvalEntry.Count();

        approvalEntry.SetAutoCalcFields("Sender Full Name");
        if approvalEntry.FindSet() then
            repeat
                cards.Add(CreateCard(approvalEntry));
            until (approvalEntry.Next() = 0) or (cards.Count() >= GetMaxCards());
    end;

    /// <summary>Opens the document, journal line or card behind an approval request of the current user.</summary>
    procedure OpenRecord(entryNo: Integer)
    var
        approvalEntry: Record "Approval Entry";
    begin
        approvalEntry.SetRange("Entry No.", entryNo);
        approvalEntry.SetRange("Approver ID", UserId());
        if approvalEntry.FindFirst() then
            approvalEntry.ShowRecord();
    end;

    /// <summary>Returns the texts of the control add-in in the language of the user.</summary>
    procedure GetTexts() texts: JsonObject
    begin
        texts.Add('approve', approveTxt);
        texts.Add('reject', rejectTxt);
        texts.Add('delegate', delegateTxt);
        texts.Add('undo', undoTxt);
        texts.Add('open', openTxt);
        texts.Add('refresh', refreshTxt);
        texts.Add('dismiss', dismissTxt);
        texts.Add('remaining', remainingTxt);
        texts.Add('approved', approvedTxt);
        texts.Add('rejected', rejectedTxt);
        texts.Add('delegated', delegatedTxt);
        texts.Add('notSaved', notSavedTxt);
        texts.Add('connection', connectionTxt);
        texts.Add('requestedBy', requestedByTxt);
        texts.Add('due', dueTxt);
        texts.Add('overdue', overdueTxt);
        texts.Add('changes', changesTxt);
        texts.Add('comments', commentsTxt);
        texts.Add('lines', linesTxt);
        texts.Add('askReason', askReasonTxt);
        texts.Add('otherReason', otherReasonTxt);
        texts.Add('cancel', cancelTxt);
        texts.Add('reasons', GetRejectionReasons());
        texts.Add('emptyTitle', emptyTitleTxt);
        texts.Add('emptyText', emptyTextTxt);
        texts.Add('summary', summaryTxt);
    end;

    local procedure GetRejectionReasons() reasons: JsonArray
    begin
        reasons.Add(overBudgetTxt);
        reasons.Add(missingDocumentTxt);
        reasons.Add(incorrectDetailsTxt);
    end;

    local procedure CreateCard(approvalEntry: Record "Approval Entry") card: JsonObject
    begin
        card.Add('entryNo', approvalEntry."Entry No.");
        card.Add('title', approvalEntry.RecordCaption());
        card.Add('headline', GetHeadline(approvalEntry));
        card.Add('amount', GetAmountText(approvalEntry));
        card.Add('sender', GetSenderName(approvalEntry));
        card.Add('dueDate', Format(approvalEntry."Due Date"));
        card.Add('overdue', (approvalEntry."Due Date" <> 0D) and approvalEntry.IsOverdue());
        card.Add('changes', DelChr(approvalEntry.GetChangeRecordDetails(), '<', '; '));
        AddComments(card, approvalEntry);
        AddDocumentLines(card, approvalEntry);
    end;

    // 27/12/2026 SAZ: begin - approvers had to open every order to see what is being bought or sold
    local procedure AddDocumentLines(card: JsonObject; approvalEntry: Record "Approval Entry")
    var
        lines: JsonArray;
        lineCount: Integer;
    begin
        case approvalEntry."Table ID" of
            Database::"Purchase Header":
                lines := GetPurchaseLines(approvalEntry."Record ID to Approve", lineCount);
            Database::"Sales Header":
                lines := GetSalesLines(approvalEntry."Record ID to Approve", lineCount);
        end;
        card.Add('lines', lines);
        card.Add('lineCount', lineCount);
    end;

    local procedure GetPurchaseLines(documentRecordId: RecordId; var lineCount: Integer) lines: JsonArray
    var
        purchaseHeader: Record "Purchase Header";
        purchaseLine: Record "Purchase Line";
    begin
        // An approver without access to the document must still see the card.
        if not (purchaseHeader.ReadPermission() and purchaseLine.ReadPermission()) then
            exit;
        purchaseHeader.SetLoadFields("No.");
        if not purchaseHeader.Get(documentRecordId) then
            exit;

        purchaseLine.SetRange("Document Type", purchaseHeader."Document Type");
        purchaseLine.SetRange("Document No.", purchaseHeader."No.");
        purchaseLine.SetFilter(Type, '<>%1', purchaseLine.Type::" ");
        lineCount := purchaseLine.Count();

        purchaseLine.SetLoadFields(Quantity, Description, "Line Amount");
        purchaseLine.SetCurrentKey("Line Amount");
        purchaseLine.Ascending(false);
        if purchaseLine.FindSet() then
            repeat
                lines.Add(CreateLine(purchaseLine.Quantity, purchaseLine.Description, purchaseLine."Line Amount"));
            until (purchaseLine.Next() = 0) or (lines.Count() >= GetMaxLines());
    end;

    local procedure GetSalesLines(documentRecordId: RecordId; var lineCount: Integer) lines: JsonArray
    var
        salesHeader: Record "Sales Header";
        salesLine: Record "Sales Line";
    begin
        // An approver without access to the document must still see the card.
        if not (salesHeader.ReadPermission() and salesLine.ReadPermission()) then
            exit;
        salesHeader.SetLoadFields("No.");
        if not salesHeader.Get(documentRecordId) then
            exit;

        salesLine.SetRange("Document Type", salesHeader."Document Type");
        salesLine.SetRange("Document No.", salesHeader."No.");
        salesLine.SetFilter(Type, '<>%1', salesLine.Type::" ");
        lineCount := salesLine.Count();

        salesLine.SetLoadFields(Quantity, Description, "Line Amount");
        salesLine.SetCurrentKey("Line Amount");
        salesLine.Ascending(false);
        if salesLine.FindSet() then
            repeat
                lines.Add(CreateLine(salesLine.Quantity, salesLine.Description, salesLine."Line Amount"));
            until (salesLine.Next() = 0) or (lines.Count() >= GetMaxLines());
    end;

    local procedure CreateLine(quantity: Decimal; description: Text; lineAmount: Decimal) line: JsonObject
    begin
        line.Add('quantity', Format(quantity));
        line.Add('description', description);
        line.Add('amount', Format(lineAmount, 0, '<Precision,2:2><Standard Format,0>'));
    end;
    // 27/12/2026 SAZ: end

    local procedure GetHeadline(approvalEntry: Record "Approval Entry"): Text
    var
        partyNo: Code[20];
        partyName: Text[100];
    begin
        approvalEntry.GetCustVendorDetails(partyNo, partyName);
        if partyName <> '' then
            exit(partyName);
        exit(approvalEntry.RecordDetails());
    end;

    local procedure GetAmountText(approvalEntry: Record "Approval Entry"): Text
    var
        generalLedgerSetup: Record "General Ledger Setup";
        currencyCode: Code[10];
    begin
        // Master data requests carry no amount: showing 0.00 would be misleading.
        if approvalEntry.Amount = 0 then
            exit('');

        currencyCode := approvalEntry."Currency Code";
        if currencyCode = '' then begin
            generalLedgerSetup.SetLoadFields("LCY Code");
            if generalLedgerSetup.Get() then
                currencyCode := generalLedgerSetup."LCY Code";
        end;
        exit(DelChr(Format(approvalEntry.Amount, 0, '<Precision,2:2><Standard Format,0>') + ' ' + currencyCode, '>', ' '));
    end;

    local procedure GetSenderName(approvalEntry: Record "Approval Entry"): Text
    begin
        if approvalEntry."Sender Full Name" <> '' then
            exit(approvalEntry."Sender Full Name");
        exit(approvalEntry."Sender ID");
    end;

    // 27/12/2026 SAZ: begin - when a rejected document was sent again, the card no longer showed why it had been rejected.
    // The comments of the earlier requests are included, as on the standard Approval Comments page.
    local procedure AddComments(card: JsonObject; approvalEntry: Record "Approval Entry")
    var
        approvalCommentLine: Record "Approval Comment Line";
        comments: JsonArray;
    begin
        approvalCommentLine.SetRange("Table ID", approvalEntry."Table ID");
        approvalCommentLine.SetRange("Record ID to Approve", approvalEntry."Record ID to Approve");
        card.Add('commentCount', approvalCommentLine.Count());

        approvalCommentLine.SetLoadFields(Comment, "User ID");
        approvalCommentLine.Ascending(false);
        if approvalCommentLine.FindSet() then
            repeat
                comments.Add(CreateComment(approvalCommentLine));
            until (approvalCommentLine.Next() = 0) or (comments.Count() >= GetMaxComments());
        card.Add('comments', comments);
    end;

    local procedure CreateComment(approvalCommentLine: Record "Approval Comment Line") comment: JsonObject
    begin
        comment.Add('author', GetUserFullName(approvalCommentLine."User ID"));
        comment.Add('text', approvalCommentLine.Comment);
    end;

    local procedure GetUserFullName(userName: Code[50]): Text
    var
        user: Record User;
    begin
        // An approver without access to the users must still see the card.
        if not user.ReadPermission() then
            exit(userName);
        user.SetLoadFields("Full Name");
        user.SetRange("User Name", userName);
        if user.FindFirst() and (user."Full Name" <> '') then
            exit(user."Full Name");
        exit(userName);
    end;
    // 27/12/2026 SAZ: end

    local procedure GetMaxCards(): Integer
    begin
        exit(25);
    end;

    local procedure GetMaxLines(): Integer
    begin
        exit(3);
    end;

    local procedure GetMaxComments(): Integer
    begin
        exit(2);
    end;
}
