namespace SwipeToApprove;

permissionset 50200 "Swipe to Approve"
{
    Assignable = true;
    Caption = 'Swipe to Approve';
    Permissions =
        page "Swipe to Approve" = X,
        codeunit "Approval Deck" = X,
        codeunit "Approval Decision" = X;
}
