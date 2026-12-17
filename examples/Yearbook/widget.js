// WidgetKit supplies the size in points and the local date for this timeline
// entry. The widget does not read Calendar or the project's private files.
const names = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ink = "#F5F8FA";
const red = "#FF5159";

function text(value, size, color = ink) {
    return {type: "text", text: value, size, color, bold: true};
}

function lengths(year) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
}

function grid(date, index, title) {
    // Project arrays use 0..11. Native month numbers use 1..12.
    return {type: "month", year: date.year, month: index + 1, text: title,
        color: ink, accent: red, today: index + 1 === date.month ? date.day : 0};
}

function yearView(ctx, date, totals, split = false) {
    // Six columns across a wide desktop, three on a tall phone or a square.
    // The system sizes the cells, including months with a sixth week.
    const ratio = split ? 1 : ctx.width / ctx.height;
    const columns = ratio > 1.65 ? 6 : ratio > 1.12 ? 4 : 3;
    const spacing = Math.min(ctx.width, ctx.height) < 330 ? 3 : 5;
    const rows = [text(String(date.year), ctx.height > 450 ? 21 : 15)];
    for (let first = 0; first < 12; first += columns) {
        const cells = [];
        for (let i = first; i < first + columns; i++) {
            const month = grid(date, i, names[i]);
            month.action = "month-" + i;
            if (totals.length === 12) month.badge = String(totals[i]);
            cells.push(month);
        }
        rows.push({type: "row", spacing, children: cells});
    }
    return {type: "column", align: "center", spacing, children: rows};
}

function monthView(date, index, detail) {
    const title = names[index] + " " + date.year;
    return {type: "column", spacing: 8, children: [
        {type: "row", children: [
            text(title, 19), {type: "spacer"}, text(detail, 12, "#C3D3DC")
        ]},
        grid(date, index, ""),
        {type: "row", children: [
            {type: "button", text: "Prev", action: "prev", size: 13}, {type: "spacer"},
            {type: "button", text: "Year", action: "year", size: 13}, {type: "spacer"},
            {type: "button", text: "Next", action: "next", size: 13}
        ]}
    ]};
}

function render(ctx) {
    const date = ctx.localDate;
    if (!date) return {body: text("Update HTML to App", 12)};
    const sizes = lengths(date.year);
    const index = date.month - 1;
    let ordinal = date.day;
    for (let i = 0; i < index; i++) ordinal += sizes[i];
    const total = 337 + sizes[1]; // All months except February have 337 days in total.
    const stamp = days[date.weekday - 1] + " " + date.day + " " + names[index].slice(0, 3);
    const progress = {type: "progress", text: "Year progress", value: ordinal / total};
    const label = "Day " + ordinal + " of " + total;
    const tile = {open: "today", timeline: [date.nextMidnight], refreshAfter: 3600};
    if (ctx.family === "inline") return {...tile, body: text(stamp + " · " + label, 12)};
    if (ctx.family === "circular") return {...tile, body: {type: "column", align: "center", spacing: 0,
        children: [text(names[index].slice(0, 3), 11), text(String(date.day), 19)]}};
    if (ctx.family === "rectangular" || !ctx.capabilities?.month) {
        return {...tile, body: {type: "column", spacing: 2, children: [text(stamp, 14), text(label, 12), progress]}};
    }

    const totals = ctx.state.year === date.year && Array.isArray(ctx.state.totals) ? ctx.state.totals : [];
    tile.background = {color: "#263D45", end: "#101D2A"};
    tile.padding = ctx.width < 250 ? 12 : 10;
    if (ctx.width >= 250 && ctx.height >= 240) {
        // Keep navigation independent for each size. Opening February on a
        // large widget must not replace the year on an extra-large widget.
        const month = ctx.state.browseYear === date.year && ctx.state.views ? ctx.state.views[ctx.family] : -1;
        if (month >= 0 && month < 12) {
            const count = totals[month];
            const detail = totals.length === 12 ? count + (count === 1 ? " event" : " events") : sizes[month] + " days";
            tile.padding = 14;
            tile.body = monthView(date, month, detail);
            const ratio = ctx.width / ctx.height;
            if (ratio > 1.65 || ratio < 0.62) {
                tile.body = {type: ratio > 1 ? "row" : "column", spacing: 12,
                    children: [tile.body, yearView(ctx, date, totals, true)]};
            }
        } else {
            tile.body = yearView(ctx, date, totals);
        }
    } else {
        const month = grid(date, index, names[index] + " " + date.year);
        tile.body = month;
        if (ctx.width >= 250) {
            const remaining = total - ordinal;
            const message = totals.length === 12 ? totals[index] + (totals[index] === 1 ? " event" : " events") :
                remaining + (remaining === 1 ? " day left" : " days left");
            tile.body = {type: "row", spacing: 10, children: [
                month,
                {type: "column", spacing: 6, children: [
                    text(stamp, 17), text(label, 11), {type: "divider"}, text(message, 12)
                ]}
            ]};
        }
    }
    return tile;
}

function interact({state, family, action, localDate}) {
    const views = state.browseYear === localDate.year && state.views ? {...state.views} : {};
    let month = views[family] >= 0 ? views[family] : localDate.month - 1;
    if (action === "year") month = -1;
    else if (action === "next") month = (month + 1) % 12;
    else if (action === "prev") month = (month + 11) % 12;
    else {
        month = -1;
        for (let i = 0; i < 12; i++) {
            if (action === "month-" + i) month = i;
        }
        if (month < 0) throw new Error("Unknown month");
    }
    views[family] = month;
    return {state: {...state, views, browseYear: localDate.year}};
}
