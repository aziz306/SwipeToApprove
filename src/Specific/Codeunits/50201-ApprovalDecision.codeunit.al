namespace SwipeToApprove;

using System.Automation;
using System.Security.User;

/// <summary>
/// Applies one swipe to one approval entry through the standard approval engine.
/// Run it with "if Run() then" to catch the errors raised by the standard checks.
/// </summary>
codeunit 50201 "Approval Decision"
{
    TableNo = "Approval Entry";
    Permissions = tabledata "Approval Comment Line" = ri;

    trigger OnRun()
    begin
        ApplyDecision(Rec."Entry No.");
    end;

    var
        decisionName: Text;
        rejectionReason: Text;
        notYourRequestErr: Label 'This approval request is no longer assigned to you.';
        delegationSetupErr: Label 'Delegation is not set up for you. Ask your administrator to add you to User Setup with a substitute.';
        unknownDecisionErr: Label 'The decision %1 is not supported.', Comment = '%1 = name of the decision sent by the control add-in';

    /// <summary>Sets the decision to apply when the codeunit runs.</summary>
    /// <param name="newDecisionName">Approve, Reject or Delegate.</param>
    /// <param name="newRejectionReason">Why the request is rejected. Only used with Reject, can be empty.</param>
    procedure SetDecision(newDecisionName: Text; newRejectionReason: Text)
    begin
        decisionName := newDecisionName;
        rejectionReason := newRejectionReason;
    end;

    local procedure ApplyDecision(entryNo: Integer)
    var
        approvalEntry: Record "Approval Entry";
        approvalsMgmt: Codeunit "Approvals Mgmt.";
    begin
        approvalEntry.Get(entryNo);

        // The entry number comes from the browser, and an approval administrator may act on the requests of others:
        // a swipe must only ever decide on the user's own requests.
        if approvalEntry."Approver ID" <> UserId() then
            Error(notYourRequestErr);

        approvalEntry.SetRecFilter();
        case decisionName of
            'Approve':
                approvalsMgmt.ApproveApprovalRequests(approvalEntry);
            'Reject':
                begin
                    AddRejectionReason(approvalEntry);
                    approvalsMgmt.RejectApprovalRequests(approvalEntry);
                end;
            'Delegate':
                begin
                    CheckDelegationSetup();
                    // DelegateApprovalRequests shows a message after each call, which would interrupt the swiping.
                    approvalsMgmt.DelegateSelectedApprovalRequest(approvalEntry, true);
                end;
            else
                Error(unknownDecisionErr, decisionName);
        end;
    end;

    // 27/12/2026 SAZ: the requester finds the reason in the standard approval comments of the document.
    local procedure AddRejectionReason(approvalEntry: Record "Approval Entry")
    var
        approvalCommentLine: Record "Approval Comment Line";
    begin
        if rejectionReason = '' then
            exit;

        // The insert trigger of the table reads these two values from the filters, not from the fields.
        approvalCommentLine.SetRange("Table ID", approvalEntry."Table ID");
        approvalCommentLine.SetRange("Record ID to Approve", approvalEntry."Record ID to Approve");
        approvalCommentLine.Init();
        approvalCommentLine."Document Type" := approvalEntry."Document Type";
        approvalCommentLine."Document No." := approvalEntry."Document No.";
        approvalCommentLine."Workflow Step Instance ID" := approvalEntry."Workflow Step Instance ID";
        approvalCommentLine.Comment := CopyStr(rejectionReason, 1, MaxStrLen(approvalCommentLine.Comment));
        approvalCommentLine.Insert(true);
    end;

    // 26/12/2026 SAZ: without a user setup, the standard error blames missing permissions, which sends users the wrong way.
    local procedure CheckDelegationSetup()
    var
        userSetup: Record "User Setup";
    begin
        if not userSetup.Get(UserId()) then
            Error(delegationSetupErr);
    end;
}
