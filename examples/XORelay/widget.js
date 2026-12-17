// The full project loads this file as an ordinary script. WidgetKit runs the
// same bytes in a fresh interpreter without a DOM. Keep the game rules pure.
const Relay = (() => {
    const lines = [[0,1,2], [3,4,5], [6,7,8], [0,3,6], [1,4,7], [2,5,8], [0,4,8], [2,4,6]];
    function match(state) {
        const game = state.relay === undefined ? {v: 1, round: 1, moves: ""} : state.relay;
        if (!game || game.v !== 1 || !Number.isSafeInteger(game.round) || game.round < 1 ||
            typeof game.moves !== "string" || !/^[0-8]{0,9}$/.test(game.moves)) throw Error("Unrecognized match");
        const board = Array(9).fill("");
        let turn = game.round % 2 ? "X" : "O", win;
        for (const digit of game.moves) {
            if (board[digit] || win) throw Error("Invalid move history");
            board[digit] = turn;
            win = lines.find(line => line.every(i => board[i] === turn));
            turn = turn === "X" ? "O" : "X";
        }
        const winner = win ? board[win[0]] : "", over = !!win || game.moves.length === 9;
        return {...game, board, win, over, winner, turn,
            title: winner ? winner + " wins!" : over ? "A draw!" : turn + " to play"};
    }
    function play(state, action) {
        const game = match(state);
        const cell = /^cell-([1-9])$/.exec(action);
        let {round, moves} = game;
        if (cell && !game.over && !game.board[Number(cell[1]) - 1]) moves += String(Number(cell[1]) - 1);
        else if (action === "next" && game.over && round < Number.MAX_SAFE_INTEGER) { round++; moves = ""; }
        else throw Error("That move is not available");
        return {...state, relay: {v: 1, round, moves}};
    }
    return {match, play};
})();

function render(ctx) {
    const g = Relay.match(ctx.state);
    const text = (value, size, bold = false) => ({type: "text", text: value, size, bold});
    const column = (children, spacing = 4) => ({type: "column", children, spacing});
    const row = (children, spacing = 5) => ({type: "row", children, spacing});
    const space = {type: "spacer"};
    const round = "Round " + g.round;
    const last = g.moves.length ? "Last square " + (Number(g.moves.slice(-1)) + 1) : "Fresh board";

    // Lock Screen accessories are glanceable links, not miniature touch boards.
    if (ctx.family === "inline") return {open: "board", body: text("XO Relay · " + g.title, 13)};
    if (ctx.family === "circular") return {open: "board", body: {type: "column", align: "center", spacing: 0,
        children: [text(g.winner || (g.over ? "=" : g.turn), 25, true), text(g.winner ? "WINS" : g.over ? "DRAW" : "TURN", 10)]}};
    if (ctx.family === "rectangular") return {open: "board", body: column([text("XO Relay", 13), text(g.title, 17, true)])};

    // On short widgets the heading and board sit side by side when width allows.
    // An occupied square opens the match. Only empty squares can change it.
    const tall = ctx.height >= 230, wide = ctx.width >= 285;
    const wideBoard = ctx.width >= 480, tallBoard = ctx.height >= 480;
    // A short widget must fit three tappable rows. On a desktop or iPad widget
    // give that same board larger marks and targets, not just extra margins.
    const size = tallBoard ? Math.min(65, Math.floor(ctx.width * .17)) :
        wideBoard ? Math.min(55, Math.floor(ctx.height * .13)) :
        tall ? Math.min(30, Math.max(20, Math.floor((ctx.height - 190) / 6))) :
        Math.min(18, Math.max(14, Math.floor((ctx.height - 60) / 6)));
    const rows = [0, 3, 6].map(start => {
        const cells = g.board.slice(start, start + 3).map((mark, offset) => {
            const n = start + offset + 1, live = !g.over && !mark;
            return {type: live ? "button" : "link", action: live ? "cell-" + n : "board",
                text: mark || String(n), bold: !!mark, size};
        });
        return row([space, cells[0], space, cells[1], space, cells[2], space], 2);
    });
    const board = column(rows, tall ? 12 : 2);
    const next = {type: "button", action: "next", text: "Next round", size: 14, bold: true};
    const title = row([text("XO Relay", tall ? 21 : 14, true), space, text(round, 13)]);
    const status = g.over ? {...next, text: g.title + " · Next"} : text(g.title, tall ? 24 : 16, true);
    const score = column([status, text(last, 13)]);
    let body;
    if (!tall && !wide) body = column([row([text("XO", 13, true), space, status], 2), board], 4);
    else if (!tall) body = column([title, row([score, board], 8)], 4);
    else {
        // Larger sizes earn their space with a score sheet. The player can see
        // how a winning line developed instead of just seeing enlarged buttons.
        const history = Array.from(g.moves, (digit, i) =>
            text((i + 1) + ".  " + g.board[Number(digit)] + "   ·   Square " + (Number(digit) + 1), 15));
        const limit = tallBoard ? 9 : wideBoard ? Math.min(7, Math.floor((ctx.height - 90) / 29)) : 2;
        const journal = column([text("Recent moves", 16, true),
            ...(history.length ? history.slice(-limit).reverse() : [text("Your first mark goes here.", 14)])]);
        const divider = {type: "divider"};
        if (wideBoard) {
            // Like the landscape app, put the score and history beside the board.
            body = column([title, divider, row([score, board, journal], 12)], 12);
        } else {
            body = column([title, divider, status, board, divider, journal], tallBoard ? 16 : 8);
        }
    }
    // Intentionally omit background so each widget can use its owner's setting.
    return {body, open: "board", padding: tall ? 16 : 9};
}

function interact(ctx) {
    const state = Relay.play(ctx.state, ctx.action);
    return {state, message: {round: state.relay.round, moves: state.relay.moves.length}};
}
