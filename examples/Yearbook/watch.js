// The watch browses months offline. Only the current local date is needed.
// The same Monday-first native grid also draws the project's widget.
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function text(value, size) {
    return {type: "text", text: value, size, color: "#F4F7FA", bold: true};
}

function lengths(year) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
}

function render(ctx) {
    const date = ctx.localDate;
    if (!date || !ctx.capabilities?.month) return {body: text("Update HTML to App", 12)};
    const month = ctx.state.year === date.year ? ctx.state.month : date.month - 1;
    const count = lengths(date.year)[month];
    const today = month + 1 === date.month ? date.day : 0;
    return {background: {color: "#263D45", end: "#101D2A"}, padding: 6,
        body: {type: "column", spacing: 4, children: [
            {type: "row", spacing: 4, children: [
                text(months[month] + " " + date.year, 14), {type: "spacer"}, text(count + " days", 10)
            ]},
            {type: "month", year: date.year, month: month + 1, text: "", today, color: "#F5F8FA"},
            {type: "row", spacing: 4, children: [
                {type: "button", text: "Prev", action: "prev", size: 12},
                {type: "button", text: "Next", action: "next", size: 12}
            ]}
        ]}};
}

function interact({state, action, localDate}) {
    if (action !== "next" && action !== "prev") throw new Error("Unknown action");
    const month = state.year === localDate.year ? state.month : localDate.month - 1;
    const next = (month + (action === "next" ? 1 : 11)) % 12;
    return {state: {year: localDate.year, month: next}};
}
