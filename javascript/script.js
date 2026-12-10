const steps = document.querySelectorAll(".step");
const nextButtons = document.querySelectorAll(".next-btn");
const backButtons = document.querySelectorAll(".back-btn");

let currentStep = 0;

/* The last step is the "finish" page, all the others are questions */
const FINAL_STEP = steps.length - 1;
const QUESTION_COUNT = steps.length - 1;

/* Short names shown in the question list on the left */
const QUESTION_LABELS = [
    "Budget",
    "Phone lifespan",
    "Daily usage",
    "Speed",
    "Camera use",
    "Zoom",
    "Battery",
    "Toughness",
    "Size",
    "Current phone",
    "Switching OS"
];

/* Questions the visitor left without an answer (skipped / jumped away) */
const skipped = new Set();

const questionList = document.getElementById("question-list");
const navSummary = document.getElementById("nav-summary");
const navHint = document.getElementById("nav-hint");
const quizLayout = document.getElementById("quiz-layout");
const missingBox = document.getElementById("missing-box");
const finishIcon = document.getElementById("finish-icon");
const finishLabel = document.getElementById("finish-label");
const finishText = document.getElementById("finish-text");


/* =========================
   SAVE / RESTORE PROGRESS
   (so a page reload, e.g. after changing
   adblocker settings, doesn't lose answers)
========================= */

const STORAGE_KEY = "phoneFinderProgress";
const ALL_INPUTS = 'input[type="radio"], input[type="checkbox"]';

function saveProgress() {

    try {

        const answers = {};

        document.querySelectorAll(ALL_INPUTS).forEach(input => {

            if (input.checked) {

                if (!answers[input.name]) {
                    answers[input.name] = [];
                }

                answers[input.name].push(input.value);

            }

        });

        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                step: currentStep,
                answers: answers,
                skipped: [...skipped]
            })
        );

    } catch (error) {
        /* storage not available: ignore */
    }

}

function restoreProgress() {

    try {

        const saved =
            JSON.parse(sessionStorage.getItem(STORAGE_KEY));

        if (!saved) return;

        document.querySelectorAll(ALL_INPUTS).forEach(input => {

            const values = saved.answers[input.name] || [];

            input.checked = values.includes(input.value);

        });

        (saved.skipped || []).forEach(index => skipped.add(index));

        if (saved.step >= 0 && saved.step < steps.length) {
            currentStep = saved.step;
        }

    } catch (error) {
        /* nothing saved or unreadable: start fresh */
    }

}


/* =========================
   SHOW STEP
========================= */

function showStep(index) {

    steps.forEach((step, stepIndex) => {

        step.classList.toggle(
            "active",
            stepIndex === index
        );

    });


    updateProgress();

    renderNav();

    renderFinish();

    saveProgress();


    steps[index].closest("main").scrollTop = 0;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* =========================
   PROGRESS BAR
========================= */

function updateProgress() {

    const questionSteps = 11;

    const progressBars =
        document.querySelectorAll(".progress-fill");


    progressBars.forEach((bar, index) => {

        const percentage =
            ((index + 1) / questionSteps) * 100;

        bar.style.width = percentage + "%";

    });

}


/* =========================
   CHECK ANSWER
========================= */

function hasAnswer(step) {

    const inputs =
        step.querySelectorAll(
            'input[type="radio"], input[type="checkbox"]'
        );


    if (inputs.length === 0) {
        return true;
    }


    return [...inputs].some(input => input.checked);

}


/* =========================
   ERROR MESSAGE
========================= */

function showError(step) {

    let error =
        step.querySelector(".error-message");


    if (!error) {

        error = document.createElement("p");

        error.className = "error-message";
        error.setAttribute("role", "alert");

        error.textContent =
            "Please pick an answer to continue, or use “Skip for now” and come back to this question later.";


        const questionCard =
            step.querySelector(".question-card");


        questionCard.appendChild(error);

    }

    error.scrollIntoView({ block: "center" });

}


function removeError(step) {

    const error =
        step.querySelector(".error-message");


    if (error) {
        error.remove();
    }

}


/* =========================
   NEXT BUTTONS
========================= */

nextButtons.forEach(button => {

    button.addEventListener("click", () => {

        const current =
            steps[currentStep];


        if (!hasAnswer(current)) {

            showError(current);

            return;

        }


        removeError(current);


        /* Go to the next step (only after the adblock check passes) */

        const goNext = () => {

            goToStep(currentStep + 1, { gate: false });

        };


        if (typeof window.adblockGate === "function") {

            window.adblockGate(goNext);

        } else {

            goNext();   // adblock.js not loaded: behave as before

        }

    });

});


/* =========================
   BACK BUTTONS
========================= */

backButtons.forEach(button => {

    button.addEventListener("click", () => {

        goToStep(currentStep - 1);

    });

});


/* =========================
   GO TO A STEP
   (used by Next, Skip, Back, the question list
   and the "still open" links on the last page)
========================= */

function goToStep(target, options) {

    const useGate = !options || options.gate !== false;

    if (target === currentStep || target < 0 || target > FINAL_STEP) {
        return;
    }

    const leave = () => {

        /* Leaving a question without an answer = skipped for now */
        if (currentStep < QUESTION_COUNT && !hasAnswer(steps[currentStep])) {
            skipped.add(currentStep);
        }

        removeError(steps[currentStep]);

        currentStep = target;

        showStep(currentStep);

    };

    /* Moving forward goes through the adblock check, like before */
    if (target > currentStep && useGate && typeof window.adblockGate === "function") {

        window.adblockGate(leave);

    } else {

        leave();

    }

}


/* =========================
   SKIP BUTTONS
   (added next to every "Next" button)
========================= */

document.querySelectorAll(".navigation").forEach(navigation => {

    const next = navigation.querySelector(".next-btn");

    if (!next) return;

    const skip = document.createElement("button");

    skip.type = "button";
    skip.className = "skip-btn";
    skip.textContent = "Skip for now";

    skip.addEventListener("click", () => {
        goToStep(currentStep + 1);
    });

    navigation.insertBefore(skip, next);

});


/* =========================
   QUESTION LIST (LEFT SIDE)
========================= */

function questionLabel(index) {
    return QUESTION_LABELS[index] || "Question " + (index + 1);
}

function missingQuestions() {

    const missing = [];

    for (let i = 0; i < QUESTION_COUNT; i++) {
        if (!hasAnswer(steps[i])) missing.push(i);
    }

    return missing;

}

function questionStatus(index) {

    if (hasAnswer(steps[index])) return "done";

    return skipped.has(index) ? "skipped" : "todo";

}

function renderNav() {

    if (!questionList) return;

    const missing = missingQuestions();

    questionList.replaceChildren();

    for (let i = 0; i < QUESTION_COUNT; i++) {

        const status = questionStatus(i);

        const stateText = {
            done: "Answered",
            skipped: "Skipped",
            todo: "Not answered yet"
        }[status];

        const item = document.createElement("li");
        const button = document.createElement("button");

        button.type = "button";
        button.className = "nav-item nav-" + status +
            (i === currentStep ? " nav-current" : "");
        button.setAttribute(
            "aria-label",
            "Question " + (i + 1) + ": " + questionLabel(i) + " (" + stateText + ")"
        );

        if (i === currentStep) {
            button.setAttribute("aria-current", "step");
        }

        const dot = document.createElement("span");
        dot.className = "nav-dot";
        dot.textContent = status === "done" ? "✓" : String(i + 1);

        const title = document.createElement("span");
        title.className = "nav-title";
        title.textContent = questionLabel(i);

        const state = document.createElement("span");
        state.className = "nav-state";
        state.textContent = status === "done" ? "" : (status === "skipped" ? "Skipped" : "");

        button.append(dot, title, state);

        button.addEventListener("click", () => goToStep(i));

        item.appendChild(button);
        questionList.appendChild(item);

    }

    /* Last item: the finish page */
    const finishItem = document.createElement("li");
    const finishButton = document.createElement("button");

    finishButton.type = "button";
    finishButton.className = "nav-item nav-finish" +
        (currentStep === FINAL_STEP ? " nav-current" : "") +
        (missing.length === 0 ? " nav-done" : "");
    finishButton.setAttribute("aria-label", "Review and finish");

    if (currentStep === FINAL_STEP) {
        finishButton.setAttribute("aria-current", "step");
    }

    const finishDot = document.createElement("span");
    finishDot.className = "nav-dot";
    finishDot.textContent = "★";

    const finishTitle = document.createElement("span");
    finishTitle.className = "nav-title";
    finishTitle.textContent = "Review & finish";

    finishButton.append(finishDot, finishTitle);
    finishButton.addEventListener("click", () => goToStep(FINAL_STEP));

    finishItem.appendChild(finishButton);
    questionList.appendChild(finishItem);

    /* Summary + friendly hint */
    const answered = QUESTION_COUNT - missing.length;

    navSummary.textContent = answered + " of " + QUESTION_COUNT + " answered";

    if (missing.length === 0) {

        navHint.textContent = "All done, you can find your phone now! 🎉";

    } else {

        navHint.textContent =
            "Still open: " + missing.map(i => i + 1).join(", ") +
            ". No rush, you can come back to them anytime. 🙂";

    }

    /* On small screens the list scrolls sideways: keep the current one in view */
    const current = questionList.querySelector(".nav-current");

    if (current && questionList.scrollWidth > questionList.clientWidth) {
        questionList.scrollLeft =
            current.parentElement.offsetLeft - questionList.clientWidth / 2;
    }

}


/* =========================
   FINISH PAGE: FRIENDLY "STILL OPEN" MESSAGE
========================= */

function renderFinish() {

    if (!missingBox) return;

    const missing = missingQuestions();

    const findButton =
        document.querySelector("#phoneForm .find-btn");

    missingBox.replaceChildren();

    if (missing.length === 0) {

        missingBox.hidden = true;

        finishIcon.textContent = "✓";
        finishLabel.textContent = "Questionnaire complete";
        finishText.textContent =
            "You've answered all the questions. " +
            "We can now find the smartphone that best matches " +
            "your budget, usage and preferences.";

        findButton.classList.remove("is-disabled");
        findButton.removeAttribute("aria-disabled");

        return;

    }

    finishIcon.textContent = "!";
    finishLabel.textContent = "Almost there";
    finishText.textContent =
        "Thanks for getting this far! We need an answer to every question " +
        "to find your best match.";

    findButton.classList.add("is-disabled");
    findButton.setAttribute("aria-disabled", "true");

    const intro = document.createElement("p");

    intro.className = "missing-intro";

    const strong = document.createElement("strong");
    strong.textContent = "Almost there! 😊 ";

    intro.append(
        strong,
        missing.length === 1
            ? "One question is still waiting for your answer. Tap it to jump straight there:"
            : missing.length + " questions are still waiting for your answers. Tap one to jump straight there:"
    );

    const list = document.createElement("ul");

    list.className = "missing-list";

    missing.forEach(index => {

        const item = document.createElement("li");
        const link = document.createElement("button");

        link.type = "button";
        link.className = "missing-link";
        link.textContent = "Question " + (index + 1) + " · " + questionLabel(index);

        link.addEventListener("click", () => goToStep(index));

        item.appendChild(link);
        list.appendChild(item);

    });

    const reassurance = document.createElement("p");

    reassurance.className = "missing-note";
    reassurance.textContent = "Don't worry, all your other answers are saved.";

    missingBox.append(intro, list, reassurance);

    missingBox.hidden = false;

}


/* =========================
   REMOVE ERROR AFTER ANSWER
========================= */

document.querySelectorAll(
    'input[type="radio"], input[type="checkbox"]'
).forEach(input => {

    input.addEventListener("change", () => {

        removeError(
            input.closest(".step")
        );

        renderNav();

        renderFinish();

        saveProgress();

    });

});


/* =========================
   FORM SUBMIT
========================= */

document
    .getElementById("phoneForm")
    .addEventListener("submit", function(event) {

        event.preventDefault();

        /* Every question must be answered before we show results */
        if (missingQuestions().length > 0) {

            renderFinish();

            missingBox.scrollIntoView({ behavior: "smooth", block: "center" });

            return;

        }

        showPhoneRecommendations();

    });


/* Start */

restoreProgress();

showStep(currentStep);


/* After the adblock "check again" reload: check again and continue if OK */

try {

    if (sessionStorage.getItem("adblockResume") === "1") {

        sessionStorage.removeItem("adblockResume");

        if (typeof window.adblockGate === "function") {

            window.adblockGate(() => {

                goToStep(currentStep + 1, { gate: false });

            });

        }

    }

} catch (error) {
    /* storage not available: ignore */
}

/* =========================
   PHONE RECOMMENDATIONS
   ========================= */
const phoneResults = document.getElementById("phone-results");
const resultsList = document.getElementById("results-list");
const resultsSummary = document.getElementById("results-summary");
const questionnaire = document.getElementById("phoneForm");

function selectedValue(name) {
    return document.querySelector('input[name="' + name + '"]:checked')?.value || "";
}

function selectedValues(name) {
    return [...document.querySelectorAll('input[name="' + name + '"]:checked')].map(input => input.value);
}

function phoneMatch(phone, answers) {
    const tags = new Set(phone.tags);
    let score = 0;
    const reasons = [];
    const reward = (condition, points, reason) => {
        if (condition) { score += points; if (reason) reasons.push(reason); }
    };

    reward(answers.performance === "basic" && (tags.has("basic") || tags.has("balanced")), 4, "Suitable for everyday tasks");
    reward(answers.performance === "fast" && (tags.has("fast") || tags.has("balanced")), 5, "Responsive everyday performance");
    reward(answers.performance === "maximum" && (tags.has("fast") || tags.has("gaming")), 8, "Performance-oriented option");

    reward(answers.usage.includes("gaming") && tags.has("gaming"), 9, "Good fit for gaming");
    reward(answers.usage.includes("gaming") && tags.has("fast"), 3);
    reward(answers.usage.includes("work") && (tags.has("large") || tags.has("fast") || tags.has("storage")), 4, "Useful for multitasking");
    reward(answers.usage.includes("social") && (tags.has("camera") || tags.has("video") || tags.has("balanced")), 3, "Suited to social media");

    reward(answers.camera === "photography" && tags.has("camera"), 9, "Camera-focused choice");
    reward(answers.camera === "social" && (tags.has("camera") || tags.has("video")), 5, "Good for photos and videos");
    reward(answers.zoom === "important" && tags.has("zoom"), 8, "Zoom-focused option");
    reward(answers.zoom === "maybe" && tags.has("zoom"), 2);

    reward(answers.battery === "multi-day" && tags.has("battery"), 9, "Battery-focused choice");
    reward(answers.battery === "full-day" && tags.has("battery"), 4, "Battery emphasis");
    reward(answers.durability === "outdoors" && tags.has("rugged"), 12, "Rugged design");
    reward(answers.durability === "drops" && (tags.has("rugged") || tags.has("repair")), 4, "Durability or repairability emphasis");
    reward(answers.phone_lifetime === "5+" && (tags.has("longlife") || tags.has("repair")), 8, "Long-term use emphasis");
    reward(answers.phone_lifetime === "3-4" && tags.has("longlife"), 3);

    reward(answers.size === "compact" && tags.has("compact"), 8, "Compact design");
    reward(answers.size === "large" && (tags.has("large") || tags.has("fold")), 7, "Large-screen option");
    reward(answers.size === "standard" && !tags.has("large") && !tags.has("fold"), 2);

    // Break close ties in favor of a lower indicative starting price.
    score += Math.max(0, 2 - phone.min / 1000);
    return { ...phone, score, reasons: [...new Set(reasons)].slice(0, 3) };
}

function showPhoneRecommendations() {
    const answers = {
        budget: selectedValue("budget"),
        phone_lifetime: selectedValue("phone_lifetime"),
        usage: selectedValues("usage"),
        performance: selectedValue("performance"),
        camera: selectedValue("camera"),
        zoom: selectedValue("zoom"),
        battery: selectedValue("battery"),
        durability: selectedValue("durability"),
        size: selectedValue("size"),
        current_os: selectedValue("current_os"),
        switch_os: selectedValue("switch_os")
    };
    const maxBudget = { under250: 250, "250-450": 450, "450-750": 750, premium: Infinity }[answers.budget] ?? Infinity;
    const catalog = Array.isArray(window.PHONE_CATALOG) ? window.PHONE_CATALOG : [];
    const eligible = catalog.filter(phone => {
        if (phone.min > maxBudget) return false;
        if (answers.switch_os === "no" && ["ios", "android"].includes(answers.current_os)) {
            return phone.os === answers.current_os;
        }
        return true;
    });
    const matches = eligible.map(phone => phoneMatch(phone, answers))
        .sort((a, b) => b.score - a.score || a.min - b.min);
    const top = matches.slice(0, 3);

    resultsList.replaceChildren();
    if (top.length === 0) {
        const empty = document.createElement("p");
        empty.textContent = "No phones match your budget and operating-system requirements. Try changing one of those answers.";
        resultsList.appendChild(empty);
    }
    top.forEach((phone, index) => {
        const card = document.createElement("article");
        card.className = index === 0 ? "result-card result-card-best" : "result-card";
        const title = document.createElement("h3");
        title.textContent = phone.name;
        const price = document.createElement("p");
        price.className = "result-price";
        price.textContent = phone.min === phone.max ? "Around €" + phone.min : "€" + phone.min + "–€" + phone.max;
        const rank = document.createElement("span");
        rank.className = "result-rank";
        rank.textContent = index === 0 ? "★ Our top recommendation" : "Alternative #" + index;
        const details = document.createElement("p");
        details.textContent = phone.reasons.length ? phone.reasons.join(" · ") : "Matches your budget and OS preferences";
        card.append(rank, title, price, details);
        if (index === 0) {
            const explanation = document.createElement("p");
            explanation.className = "result-best-explanation";
            explanation.textContent = "This phone scored highest for your answers among the models within your budget and OS preference.";
            card.appendChild(explanation);
        }
        resultsList.appendChild(card);
    });
    resultsSummary.textContent = top.length ? "We picked your best match" + (top.length > 1 ? " and " + (top.length - 1) + " alternative" + (top.length > 2 ? "s" : "") : "") + " from " + eligible.length + " eligible phones." : "No matching phones found. Change your budget or OS preference to see recommendations.";
    questionnaire.hidden = true;
    quizLayout.classList.add("show-results");
    phoneResults.hidden = false;
    phoneResults.scrollIntoView({ behavior: "smooth", block: "start" });
}

document.getElementById("edit-answers").addEventListener("click", () => {
    phoneResults.hidden = true;
    questionnaire.hidden = false;
    quizLayout.classList.remove("show-results");
    currentStep = 0;
    showStep(currentStep);
});
