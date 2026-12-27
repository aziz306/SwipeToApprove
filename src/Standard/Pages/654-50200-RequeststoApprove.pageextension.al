namespace SwipeToApprove;

using System.Automation;

// 26/12/2026 SAZ: this project is published under the ERP NextWave brand, so its prefix is ENW.
pageextension 50200 "ENW Requests to Approve" extends "Requests to Approve"
{
    actions
    {
        addlast(processing)
        {
            action("ENW SwipeMode")
            {
                ApplicationArea = All;
                Caption = 'Swipe Mode';
                Image = Approvals;
                RunObject = page "Swipe to Approve";
                ToolTip = 'Handle your open approval requests as a deck of cards: swipe right to approve, left to reject, up to delegate.';
            }
        }
        addlast(Category_Process)
        {
            actionref("ENW SwipeMode_Promoted"; "ENW SwipeMode")
            {
            }
        }
    }
}
