/* Swipe Deck - control add-in for Business Central. No external library. MIT License. */
var SwipeDeck = (function () {
    'use strict';

    // A decision only leaves the browser after this delay, so that a wrong swipe can be undone.
    var UNDO_DELAY = 4000;
    // Blocks a second decision while the card flies out: a double click must not decide on the next card.
    var LOCK_DELAY = 350;
    var VISIBLE_CARDS = 3;
    var MIN_HEIGHT = 300;    // smallest visible height in pixels that the deck adapts to
    var EDGE = 12;           // distance in pixels from the border of the deck where the mouse is considered to be leaving
    var EXIT_DELAY = 120;    // silence after which it has left
    var MAX_REASON_LENGTH = 80; // length of an approval comment in Business Central
    var DONE_TEXT = { Approve: 'approved', Reject: 'rejected', Delegate: 'delegated' };

    var texts = {};
    var cards = [];
    var remaining = 0;
    var pending = null;      // decision that can still be undone
    var inFlight = {};       // decisions sent to Business Central, waiting for the answer
    var stats = { Approve: 0, Reject: 0, Delegate: 0 };
    var drag = null;
    var exitTimer = null;
    var locked = false;
    var loaded = false;
    var ui = {};

    // ---------- Helpers ----------

    // Text always goes through textContent: names and comments come from users and must never be read as HTML.
    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) { node.className = className; }
        if (text !== undefined) { node.textContent = text; }
        return node;
    }

    function button(className, onClick) {
        var node = el('button', className);
        node.type = 'button';
        node.addEventListener('click', onClick);
        return node;
    }

    function format(text, values) {
        return (text || '').replace(/%(\d)/g, function (match, number) {
            var value = values[number - 1];
            return value === undefined ? match : value;
        });
    }

    function send(eventName, args, onError) {
        Microsoft.Dynamics.NAV.InvokeExtensibilityMethod(eventName, args || [], false, null, onError);
    }

    function isWaiting(entryNo) {
        return Boolean(inFlight[entryNo]) || (pending !== null && pending.card.entryNo === entryNo);
    }

    // ---------- Layout ----------

    function start(container) {
        container.textContent = '';
        ui.root = el('div', 'sd-root');
        ui.root.tabIndex = -1;

        ui.header = el('div', 'sd-header');
        ui.counter = el('div', 'sd-counter');
        ui.refresh = button('sd-link', refresh);
        ui.header.append(ui.counter, ui.refresh);

        ui.error = el('div', 'sd-error');
        ui.error.setAttribute('role', 'alert');
        ui.error.hidden = true;
        ui.errorText = el('span');
        ui.errorClose = button('sd-link', function () {
            ui.error.hidden = true;
            // 27/12/2026 SAZ: the card gets taller, so the document lines hidden to make room for the message fit again.
            if (!drag) { render(); }
        });
        ui.error.append(ui.errorText, ui.errorClose);

        ui.deck = el('div', 'sd-deck');

        ui.actions = el('div', 'sd-actions');
        ui.reject = button('sd-action sd-reject', function () { choose('Reject'); });
        ui.delegate = button('sd-action sd-delegate', function () { choose('Delegate'); });
        ui.approve = button('sd-action sd-approve', function () { choose('Approve'); });
        ui.actions.append(ui.reject, ui.delegate, ui.approve);

        createSheet();

        ui.toast = el('div', 'sd-toast');
        ui.toast.setAttribute('role', 'status');
        ui.toastText = el('span');
        ui.undo = button('sd-link', undo);
        ui.toast.append(ui.toastText, ui.undo);

        ui.root.append(ui.header, ui.error, ui.deck, ui.actions, ui.sheet, ui.toast);
        container.append(ui.root);

        document.addEventListener('keydown', onKeyDown);
        followPointer();
        // 27/12/2026 SAZ: a phone stops the timers of an app in the background, so the decision is sent before.
        document.addEventListener('visibilitychange', function () { if (document.hidden) { commitPending(); } });
        fitToScreen(container);
        // 27/12/2026 SAZ: the number of document lines on a card depends on its height.
        window.addEventListener('resize', function () { if (!drag) { render(); } });
        send('ControlReady');
    }

    // 27/12/2026 SAZ: in the iPhone app, the frame of the add-in is taller than the visible area: the decision buttons were
    // hidden, and so was Undo, because the page scrolled down to show the rejection reasons.
    function fitToScreen(container) {
        var steps = Array.from({ length: 101 }, function (value, index) { return index / 100; });
        var observer = new IntersectionObserver(function (entries) {
            var entry = entries[entries.length - 1];
            var visible = entry.intersectionRect;
            // Only trusted while the top is visible: otherwise the user has scrolled the page.
            if (visible.height < MIN_HEIGHT || visible.top - entry.boundingClientRect.top > 1) { return; }
            var height = visible.height < entry.boundingClientRect.height - 1 ? visible.height + 'px' : '';
            if (height === ui.root.style.height) { return; }
            ui.root.style.height = height;
            if (!drag) { render(); }
        }, { threshold: steps });
        observer.observe(container);
        // The observer says nothing when the frame and its visible part change together: measure again.
        window.addEventListener('resize', function () {
            ui.root.style.height = '';
            observer.unobserve(container);
            observer.observe(container);
        });
    }

    // 27/12/2026 SAZ: asks why a card is rejected, so that the requester knows what to change.
    function createSheet() {
        ui.sheet = el('div', 'sd-sheet');
        ui.sheet.hidden = true;
        ui.sheet.tabIndex = -1;
        ui.sheet.setAttribute('role', 'dialog');
        ui.sheet.setAttribute('aria-labelledby', 'sd-question');
        ui.question = el('div', 'sd-question');
        ui.question.id = 'sd-question';
        ui.reasons = el('div', 'sd-reasons');

        var row = el('form', 'sd-reason-row');
        ui.reason = el('input', 'sd-reason');
        ui.reason.type = 'text';
        ui.reason.maxLength = MAX_REASON_LENGTH;
        ui.reason.autocomplete = 'off';
        ui.sheetReject = el('button', 'sd-action sd-reject');
        ui.sheetReject.type = 'submit';
        row.append(ui.reason, ui.sheetReject);

        ui.cancel = button('sd-link sd-cancel', closeSheet);
        row.addEventListener('submit', function (event) {
            event.preventDefault();
            decide('Reject', ui.reason.value.trim());
        });
        ui.sheet.append(ui.question, ui.reasons, row, ui.cancel);
    }

    function setTexts(newTexts) {
        texts = newTexts;
        setAction(ui.reject, '←', texts.reject);
        setAction(ui.delegate, '↑', texts.delegate);
        setAction(ui.approve, '→', texts.approve);
        ui.undo.textContent = texts.undo;
        ui.refresh.textContent = texts.refresh;
        ui.errorClose.textContent = texts.dismiss;
        ui.sheetReject.textContent = texts.reject;
        ui.cancel.textContent = texts.cancel;
        ui.reason.placeholder = texts.otherReason || '';
        ui.reason.setAttribute('aria-label', texts.otherReason || '');
        ui.reasons.textContent = '';
        (texts.reasons || []).forEach(function (reason) {
            var chip = button('sd-chip', function () { decide('Reject', reason); });
            chip.textContent = reason;
            ui.reasons.append(chip);
        });
        render();
    }

    function setAction(node, arrow, label) {
        var icon = el('span', 'sd-arrow', arrow);
        icon.setAttribute('aria-hidden', 'true');
        node.textContent = '';
        node.append(icon, el('span', '', label));
    }

    // ---------- Rendering ----------

    function render() {
        drag = null;
        ui.deck.querySelectorAll('.sd-card:not(.sd-leaving), .sd-empty').forEach(function (node) { node.remove(); });

        ui.counter.textContent = loaded ? format(texts.remaining, [remaining]) : '';
        ui.actions.hidden = cards.length === 0;

        cards.slice(0, VISIBLE_CARDS).forEach(function (card, position) {
            var node = createCard(card);
            node.style.setProperty('--position', position);
            node.style.zIndex = VISIBLE_CARDS - position;
            if (position === 0) {
                node.classList.add('sd-top');
                listenToSwipes(node);
            } else {
                // Cards underneath must not be read or reached before their turn.
                node.inert = true;
            }
            ui.deck.append(node);
            fitLines(node);
        });

        if (loaded && cards.length === 0 && remaining === 0) { renderEmpty(); }
    }

    function renderEmpty() {
        var node = el('div', 'sd-empty');
        var check = el('div', 'sd-check', '✓');
        check.setAttribute('aria-hidden', 'true');
        node.append(check, el('h2', '', texts.emptyTitle), el('p', '', texts.emptyText));
        // 26/12/2026 SAZ: the totals left out the last decisions while they could still be undone or refused.
        var allSaved = !pending && Object.keys(inFlight).length === 0;
        if (allSaved && stats.Approve + stats.Reject + stats.Delegate > 0) {
            node.append(el('p', 'sd-summary', format(texts.summary, [stats.Approve, stats.Reject, stats.Delegate])));
        }
        ui.deck.append(node);
    }

    function createCard(card) {
        var node = el('article', 'sd-card');
        node.append(
            el('span', 'sd-stamp sd-stamp-approve', texts.approve),
            el('span', 'sd-stamp sd-stamp-reject', texts.reject),
            el('span', 'sd-stamp sd-stamp-delegate', texts.delegate),
            el('div', 'sd-title', card.title),
            el('h2', 'sd-headline', card.headline));
        if (card.amount) { node.append(el('div', 'sd-amount', card.amount)); }

        var facts = el('dl', 'sd-facts');
        addFact(facts, texts.requestedBy, card.sender);
        addFact(facts, texts.due, card.dueDate, card.overdue);
        node.append(facts);

        var details = el('div', 'sd-details');
        if (card.changes) { addNote(details, texts.changes, [card.changes]); }
        if (card.comments && card.comments.length) { addComments(details, card); }
        if (card.lines && card.lines.length) { addLines(details, card); }
        node.append(details);

        node.append(button('sd-link sd-open', function () { send('OpenRecordRequested', [card.entryNo]); }));
        node.lastChild.textContent = texts.open;
        return node;
    }

    function addFact(facts, label, value, overdue) {
        if (!value) { return; }
        var row = el('div');
        var data = el('dd', '', value);
        if (overdue) { data.append(' ', el('span', 'sd-overdue', texts.overdue)); }
        row.append(el('dt', '', label), data);
        facts.append(row);
    }

    function addNote(node, label, lines) {
        var note = el('div', 'sd-note');
        note.append(el('div', 'sd-note-label', label));
        lines.forEach(function (line) { note.append(el('p', '', line)); });
        node.append(note);
    }

    // 27/12/2026 SAZ: shows who wrote each comment, now that the comments of the earlier requests are included.
    // The label gives the number of comments of the document, because the card only shows the latest ones.
    function addComments(node, card) {
        addNote(node, format(texts.comments, [card.commentCount || card.comments.length]), card.comments.map(function (comment) { return comment.text; }));
        node.lastChild.querySelectorAll('p').forEach(function (line, index) {
            line.className = 'sd-comment';
            line.prepend(el('span', 'sd-author', card.comments[index].author + ': '));
        });
    }

    // 27/12/2026 SAZ: approvers had to open every order to see what is being bought or sold.
    // The label gives the number of lines of the document, because the card only shows the largest ones.
    function addLines(node, card) {
        var note = el('div', 'sd-note sd-lines');
        note.append(el('div', 'sd-note-label', format(texts.lines, [card.lineCount || card.lines.length])));
        card.lines.forEach(function (line) {
            var row = el('div', 'sd-line');
            var name = line.quantity ? line.quantity + ' × ' + line.description : line.description;
            row.append(el('span', 'sd-line-name', name), el('span', 'sd-line-amount', line.amount));
            note.append(row);
        });
        node.append(note);
    }

    // Removes the smallest lines when the card is too short, so that no line is cut in half.
    // 27/12/2026 SAZ: an older comment also gives way, but the largest line stays: it says what is being approved.
    function fitLines(node) {
        var details = node.querySelector('.sd-details');
        var rows = Array.from(details.querySelectorAll('.sd-line'));
        rows.splice.apply(rows, [1, 0].concat(Array.from(details.querySelectorAll('.sd-comment + .sd-comment'))));
        while (rows.length && details.scrollHeight > details.clientHeight) {
            rows.pop().remove();
            if (!details.querySelector('.sd-line')) { details.querySelectorAll('.sd-lines').forEach(function (note) { note.remove(); }); }
        }
    }

    // ---------- Swiping ----------

    // 27/12/2026 SAZ: begin - in the mobile app a swipe did nothing, and an interrupted one blocked all the next ones.
    // Fingers use touch events, because only they can stop the app from taking the gesture to scroll the page.
    var USE_TOUCH = 'ontouchstart' in window;

    function listenToSwipes(node) {
        node.addEventListener('pointerdown', onPointerDown);
        if (!USE_TOUCH) { return; }
        node.addEventListener('touchstart', onTouchStart, { passive: false });
        node.addEventListener('touchmove', function (event) {
            if (event.cancelable) { event.preventDefault(); }
            Array.from(event.changedTouches).forEach(function (touch) { moveDrag('touch' + touch.identifier, touch); });
        }, { passive: false });
        node.addEventListener('touchend', function (event) {
            Array.from(event.changedTouches).forEach(function (touch) { endDrag('touch' + touch.identifier); });
        });
        node.addEventListener('touchcancel', cancelDrag);
    }

    // Listens to the whole document: in Business Central, a card stops receiving the mouse once the mouse has left it.
    function followPointer() {
        document.addEventListener('pointermove', function (event) {
            // The button was released where the deck could not see it.
            if (event.pointerType === 'mouse' && event.buttons === 0) { endDrag(event.pointerId); }
            watchExit(event);
            moveDrag(event.pointerId, event);
        });
        document.addEventListener('pointerup', function (event) { endDrag(event.pointerId); });
        document.addEventListener('pointercancel', function (event) { if (isDragging(event.pointerId)) { cancelDrag(); } });
        // Leaving the add-in counts as releasing the card: the release itself may never be reported.
        document.documentElement.addEventListener('pointerleave', function (event) { endDrag(event.pointerId); });
        window.addEventListener('blur', cancelDrag);
    }

    // Some browsers report nothing once the mouse is outside the frame of the add-in, not even the exit. A mouse that was
    // about to cross the edge and then goes silent has left: this counts as releasing the card.
    function watchExit(event) {
        clearTimeout(exitTimer);
        if (event.pointerType !== 'mouse' || !isDragging(event.pointerId)) { return; }
        var nextX = event.clientX + 2 * (event.clientX - drag.startX - drag.x);
        var nextY = event.clientY + 2 * (event.clientY - drag.startY - drag.y);
        if (nextX < EDGE || nextY < EDGE || nextX > window.innerWidth - EDGE || nextY > window.innerHeight - EDGE) {
            exitTimer = setTimeout(function () { endDrag(event.pointerId); }, EXIT_DELAY);
        }
    }

    function onPointerDown(event) {
        if (event.button !== 0 || !event.isPrimary || event.target.closest('button')) { return; }
        if (USE_TOUCH && event.pointerType === 'touch') { return; }
        startDrag(event.currentTarget, event.pointerId, event);
    }

    function onTouchStart(event) {
        // A tap on Open record must stay a tap.
        if (event.target.closest('button')) { return; }
        event.preventDefault();
        if (event.touches.length > 1) {
            cancelDrag();
            return;
        }
        startDrag(event.currentTarget, 'touch' + event.changedTouches[0].identifier, event.changedTouches[0]);
    }

    function startDrag(node, id, point) {
        cancelDrag(); // the end of the previous gesture may never have arrived
        if (locked) { return; }
        drag = { node: node, id: id, startX: point.clientX, startY: point.clientY, x: 0, y: 0 };
        node.classList.add('sd-dragging');
    }

    function isDragging(id) {
        return drag !== null && drag.id === id;
    }

    function moveDrag(id, point) {
        if (!isDragging(id)) { return; }
        drag.x = point.clientX - drag.startX;
        drag.y = point.clientY - drag.startY;
        drag.node.style.transform = 'translate(' + drag.x + 'px,' + drag.y + 'px) rotate(' + drag.x / 22 + 'deg)';

        var direction = getDirection(drag);
        ['Approve', 'Reject', 'Delegate'].forEach(function (decision) {
            var stamp = drag.node.querySelector('.sd-stamp-' + decision.toLowerCase());
            stamp.style.opacity = decision === direction.decision ? Math.min(direction.progress, 1) : 0;
        });
    }

    function endDrag(id) {
        if (!isDragging(id)) { return; }
        var direction = getDirection(drag);
        if (direction.progress >= 1) {
            choose(direction.decision);
        } else {
            cancelDrag();
        }
    }

    function cancelDrag() {
        clearTimeout(exitTimer);
        if (!drag) { return; }
        var node = drag.node;
        drag = null;
        node.classList.remove('sd-dragging');
        node.style.transform = '';
        node.querySelectorAll('.sd-stamp').forEach(function (stamp) { stamp.style.opacity = 0; });
    }
    // 27/12/2026 SAZ: end

    // progress reaches 1 when releasing the card counts as a decision.
    function getDirection(position) {
        var threshold = Math.min(140, Math.max(80, ui.deck.clientWidth * 0.28));
        if (position.y < 0 && -position.y > Math.abs(position.x)) {
            return { decision: 'Delegate', progress: -position.y / threshold };
        }
        return { decision: position.x > 0 ? 'Approve' : 'Reject', progress: Math.abs(position.x) / threshold };
    }

    function onKeyDown(event) {
        var decisions = { ArrowRight: 'Approve', ArrowLeft: 'Reject', ArrowUp: 'Delegate' };
        // A held key repeats: without this check it would run through the whole deck.
        if (event.repeat && event.key === 'Enter') { event.preventDefault(); }
        if (event.repeat || event.altKey || event.shiftKey) { return; }
        if (!ui.sheet.hidden && event.key === 'Escape') {
            event.preventDefault();
            closeSheet();
            return;
        }
        // The arrows and Ctrl+Z belong to the text while the user is typing a reason.
        if (event.target === ui.reason) { return; }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
            event.preventDefault();
            undo();
        } else if (!event.ctrlKey && !event.metaKey && decisions[event.key]) {
            event.preventDefault();
            choose(decisions[event.key]);
        }
    }

    // ---------- Decisions ----------

    // 27/12/2026 SAZ: rejecting first asks for a reason. Rejecting again while the question is open means: no reason.
    function choose(decision) {
        if (!ui.sheet.hidden) {
            if (decision === 'Reject') { decide('Reject'); }
        } else if (decision === 'Reject' && texts.reasons && texts.reasons.length) {
            askReason();
        } else {
            decide(decision);
        }
    }

    function askReason() {
        if (locked || cards.length === 0) { return; }
        cancelDrag();
        ui.question.textContent = format(texts.askReason, [cards[0].title]);
        ui.reason.value = '';
        ui.sheet.hidden = false;
        ui.deck.inert = true;
        ui.actions.inert = true;
        ui.sheet.focus();
        lock(); // a double click on Reject must not land on a reason
    }

    function closeSheet() {
        if (ui.sheet.hidden) { return; }
        ui.sheet.hidden = true;
        ui.deck.inert = false;
        ui.actions.inert = false;
        ui.root.focus(); // keeps the arrow keys working
        ui.header.scrollIntoView({ block: 'nearest' }); // 27/12/2026 SAZ: on a computer, Undo appears here
    }

    function decide(decision, reason) {
        if (locked || cards.length === 0) { return; }
        closeSheet();
        commitPending();

        var card = cards.shift();
        remaining -= 1;
        flyOut(ui.deck.querySelector('.sd-top'), decision);
        lock();

        pending = { card: card, decision: decision, reason: reason || '', timer: setTimeout(commitPending, UNDO_DELAY) };
        ui.toastText.textContent = format(texts[DONE_TEXT[decision]], [card.title]);
        ui.toast.className = 'sd-toast sd-visible sd-toast-' + decision.toLowerCase();
        render();
        // 27/12/2026 SAZ: a decision was lost when the user left the page before the undo delay was over.
        send('DecisionStarted', [card.entryNo, decision, pending.reason]);
    }

    function flyOut(node, decision) {
        node.classList.remove('sd-top', 'sd-dragging');
        node.classList.add('sd-leaving');
        node.inert = true;
        node.style.zIndex = VISIBLE_CARDS + 1;
        node.querySelector('.sd-stamp-' + decision.toLowerCase()).style.opacity = 1;
        node.getBoundingClientRect(); // applies the current position first, so that the exit is animated
        node.style.transform = {
            Approve: 'translate(130%, 0) rotate(18deg)',
            Reject: 'translate(-130%, 0) rotate(-18deg)',
            Delegate: 'translate(0, -130%)'
        }[decision];
        node.style.opacity = 0;
        setTimeout(function () { node.remove(); }, LOCK_DELAY);
    }

    function lock() {
        locked = true;
        setTimeout(function () { locked = false; }, LOCK_DELAY);
    }

    function hideToast() {
        ui.toast.classList.remove('sd-visible');
    }

    function undo() {
        if (!pending) { return; }
        clearTimeout(pending.timer);
        closeSheet(); // the question was about the card that now moves down
        send('DecisionUndone', [pending.card.entryNo]);
        cards.unshift(pending.card);
        remaining += 1;
        pending = null;
        hideToast();
        render();
    }

    function commitPending() {
        if (!pending) { return; }
        var sent = pending;
        clearTimeout(sent.timer);
        pending = null;
        hideToast();
        inFlight[sent.card.entryNo] = sent;
        send('DecisionMade', [sent.card.entryNo, sent.decision, sent.reason], function () {
            restoreCard(sent.card.entryNo, texts.connection);
        });
    }

    function refresh() {
        commitPending();
        send('RefreshRequested');
    }

    // ---------- Calls from AL ----------

    function loadCards(newCards, totalCount) {
        var waiting = newCards.filter(function (card) { return isWaiting(card.entryNo); });
        cards = newCards.filter(function (card) { return !isWaiting(card.entryNo); });
        remaining = totalCount - waiting.length;
        closeSheet(); // the card in question may be gone
        loaded = true;
        render();
    }

    function confirmDecision(entryNo) {
        var sent = inFlight[entryNo];
        if (!sent) { return; }
        delete inFlight[entryNo];
        stats[sent.decision] += 1;

        // Business Central only sends the first cards: ask for the next ones once these are done.
        if (cards.length === 0 && !pending && Object.keys(inFlight).length === 0) {
            if (remaining > 0) { send('RefreshRequested'); } else { render(); }
        }
    }

    function restoreCard(entryNo, errorMessage) {
        var sent = inFlight[entryNo];
        if (!sent) { return; }
        delete inFlight[entryNo];
        ui.errorText.textContent = format(texts.notSaved, [sent.card.title, errorMessage]);
        ui.error.hidden = false;
        remaining += 1;

        // Never swap the card on top: the user may be about to swipe it.
        if (cards.length === 0) {
            cards.push(sent.card);
            render();
            return;
        }
        cards.splice(1, 0, sent.card);
        if (drag) { ui.counter.textContent = format(texts.remaining, [remaining]); } else { render(); }
    }

    return {
        start: start,
        setTexts: setTexts,
        loadCards: loadCards,
        confirmDecision: confirmDecision,
        restoreCard: restoreCard
    };
})();

// Business Central calls the procedures of the control add-in as global functions.
function SetTexts(texts) { SwipeDeck.setTexts(texts); }
function LoadCards(cards, totalCount) { SwipeDeck.loadCards(cards, totalCount); }
function ConfirmDecision(entryNo) { SwipeDeck.confirmDecision(entryNo); }
function RestoreCard(entryNo, errorMessage) { SwipeDeck.restoreCard(entryNo, errorMessage); }
