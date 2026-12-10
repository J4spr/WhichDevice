const phoneCurrency = new Intl.NumberFormat("en", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0
});

const phoneFeatures = {
    basic: "Calls, messages and browsing", balanced: "A bit of everything", fast: "Quick to open apps",
    gaming: "Playing games", camera: "Taking photos", video: "Recording videos", zoom: "Photos from far away",
    battery: "More time between charges", rugged: "Tougher build", repair: "Easier to repair",
    longlife: "Keeping your phone longer", compact: "Easy to hold in one hand", large: "Large screen",
    fold: "Folds open for a bigger screen", storage: "More room for photos and apps"
};

function phoneOffer(phone) {
    if (!phone.pricewatchPath) {
        return phoneElement("span", "No shop link for this phone yet", "comparison-offer-note");
    }

    const offers = phoneElement("a", "See prices for our pick");
    offers.href = "https://tweakers.net/pricewatch/" + phone.pricewatchPath;
    offers.target = "_blank";
    offers.rel = "noopener";
    offers.setAttribute("aria-label", "See shop prices for our " + phone.name + " pick on Tweakers (opens in a new tab)");
    return offers;
}

function phoneElement(tag, content, className) {
    const element = document.createElement(tag);
    element.textContent = content;
    if (className) element.className = className;
    return element;
}

function mountPhoneComparison(root, phones, ranked = false) {
    const filterControls = ranked ? "" : `
        <div class="question-card comparison-controls">
            <label>Search models <input type="search" placeholder="e.g. Galaxy or Pixel"></label>
            <label>Phone type
                <select data-os><option value="">All phones</option><option value="android">Android phones</option><option value="ios">iPhones</option></select>
            </label>
            <label>Your budget (€) <input type="number" min="0"></label>
            <label>What matters to you? <select data-feature><option value="">Anything</option></select></label>
            <label>Sort by
                <select data-sort>
                    <option value="default">Model name</option>
                    <option value="low">Lowest starting price first</option>
                    <option value="high">Highest starting price first</option>
                </select>
            </label>
        </div>`;
    root.innerHTML = `${filterControls}
        <div class="comparison-bar">
            <p data-count role="status"></p>
            <p data-selection role="status"></p>
            <a data-compare-link href="#${root.id}-table" hidden>View comparison</a>
            <button type="button" class="back-btn" data-clear>Clear selection</button>
        </div>
        <div data-table class="comparison-table" id="${root.id}-table" tabindex="0" role="region" aria-label="Phone comparison" hidden></div>
        <div data-cards class="results-grid"></div>`;

    const search = root.querySelector('[type="search"]');
    const budget = root.querySelector('[type="number"]');
    const os = root.querySelector("[data-os]");
    const feature = root.querySelector("[data-feature]");
    const sort = root.querySelector("[data-sort]");
    const count = root.querySelector("[data-count]");
    const selection = root.querySelector("[data-selection]");
    const comparisonLink = root.querySelector("[data-compare-link]");
    const clear = root.querySelector("[data-clear]");
    const tableContainer = root.querySelector("[data-table]");
    const cards = root.querySelector("[data-cards]");
    const selected = new Map();
    const features = phone => phone.tags.map(tag => phoneFeatures[tag] ?? tag).join(", ");
    const platform = phone => phone.os === "ios" ? "iPhone" : "Android";
    const price = phone => phone.min === phone.max
        ? phoneCurrency.format(phone.min)
        : phoneCurrency.formatRange(phone.min, phone.max);

    if (!ranked) {
        const featureOptions = new Set(phones.flatMap(phone => phone.tags));
        for (const [tag, label] of Object.entries(phoneFeatures).sort((a, b) => a[1].localeCompare(b[1]))) {
            if (featureOptions.has(tag)) feature.add(new Option(label, tag));
        }
    }

    function renderSelection() {
        selection.textContent = selected.size + " of 3 selected" +
            (selected.size < 2 ? ". Choose at least 2 to compare." : ".");
        clear.disabled = selected.size === 0;
        cards.querySelectorAll('input[type="checkbox"]').forEach(input => {
            input.checked = selected.has(Number(input.value));
            input.disabled = selected.size === 3 && !input.checked;
        });
        tableContainer.hidden = selected.size < 2;
        comparisonLink.hidden = tableContainer.hidden;
        tableContainer.replaceChildren();
        if (tableContainer.hidden) return;

        const table = document.createElement("table");
        table.createCaption().textContent = "Selected phones";
        const header = table.createTHead().insertRow();
        const body = table.createTBody();
        const addHeading = (row, label, scope) => {
            const heading = phoneElement("th", label);
            heading.scope = scope;
            row.append(heading);
        };
        addHeading(header, "Model", "col");
        for (const phone of selected.values()) addHeading(header, phone.name, "col");

        const rows = [["Estimated price", price], ["Phone type", platform], ["Highlights", features]];
        if (ranked) rows.push(["Why it fits", phone => phone.reasons.join(", ") || "Fits your budget and phone preferences"]);
        for (const [label, value] of rows) {
            const row = body.insertRow();
            addHeading(row, label, "row");
            for (const phone of selected.values()) row.insertCell().textContent = value(phone);
        }
        const offers = body.insertRow();
        addHeading(offers, "Where to buy", "row");
        for (const phone of selected.values()) offers.insertCell().append(phoneOffer(phone));
        tableContainer.append(table);
    }

    function filterCatalog() {
        const query = search.value.trim().toLowerCase();
        const visible = phones.filter(phone =>
            phone.name.toLowerCase().includes(query) &&
            (!os.value || phone.os === os.value) &&
            (!budget.value || phone.min <= Number(budget.value)) &&
            (!feature.value || phone.tags.includes(feature.value))
        );
        if (sort.value === "low") visible.sort((a, b) => a.min - b.min);
        if (sort.value === "high") visible.sort((a, b) => b.min - a.min);
        if (sort.value === "default") visible.sort((a, b) => a.name.localeCompare(b.name));
        return visible;
    }

    function renderCards() {
        const visible = ranked ? phones : filterCatalog();
        count.textContent = ranked
            ? visible.length + (visible.length === 1 ? " match" : " matches")
            : visible.length + " of " + phones.length + " phones";
        cards.replaceChildren();
        if (!visible.length && !ranked) cards.append(phoneElement("p", "No phones found. Try adjusting your filters."));
        for (const phone of visible) {
            const best = ranked && phone === phones[0];
            const card = phoneElement("article", "", best ? "result-card result-card-best" : "result-card");
            if (best) card.append(phoneElement("span", "Top recommendation", "result-rank"));
            card.append(
                phoneElement("h3", phone.name),
                phoneElement("p", price(phone), "result-price"),
                phoneElement("p", platform(phone) + " · " + features(phone))
            );
            if (phone.reasons?.length) card.append(phoneElement("p", phone.reasons.join(" · "), "comparison-reasons"));

            const actions = phoneElement("div", "", "comparison-actions");
            const label = phoneElement("label", "");
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.value = phone.id;
            checkbox.setAttribute("aria-label", "Compare " + phone.name);
            checkbox.addEventListener("change", () => {
                if (checkbox.checked) selected.set(phone.id, phone);
                else selected.delete(phone.id);
                renderSelection();
            });
            label.append(checkbox, " Compare");
            actions.append(label, phoneOffer(phone));
            card.append(actions);
            cards.append(card);
        }
        renderSelection();
    }

    if (!ranked) {
        search.addEventListener("input", renderCards);
        budget.addEventListener("input", renderCards);
        for (const select of [os, feature, sort]) select.addEventListener("change", renderCards);
    }
    clear.addEventListener("click", () => {
        selected.clear();
        renderSelection();
        (search ?? cards.querySelector('input[type="checkbox"]'))?.focus();
    });
    renderCards();
}

const catalogComparison = document.getElementById("catalog-comparison");
if (catalogComparison) mountPhoneComparison(catalogComparison, window.PHONE_CATALOG);
