const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".site-nav");

document.querySelectorAll("[data-current-year]").forEach((year) => {
  year.textContent = new Date().getFullYear();
});

if (menuButton && navigation) {
  const closeMenu = () => {
    menuButton.setAttribute("aria-expanded", "false");
    navigation.classList.remove("is-open");
  };

  menuButton.addEventListener("click", () => {
    const isExpanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isExpanded));
    navigation.classList.toggle("is-open", !isExpanded);
  });

  navigation.addEventListener("click", (event) => {
    if (event.target instanceof HTMLAnchorElement) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      closeMenu();
      menuButton.focus();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 600) {
      closeMenu();
    }
  });
}

const copyEmailButton = document.querySelector("#copy-email");
const copyEmailStatus = document.querySelector("#copy-email-status");

if (copyEmailButton && copyEmailStatus) {
  const email = copyEmailButton.dataset.copyEmail;
  let feedbackTimer;

  const fallbackCopy = () => {
    if (typeof document.execCommand !== "function") {
      throw new Error("Clipboard access is unavailable in this browser.");
    }

    const temporaryInput = document.createElement("textarea");
    temporaryInput.value = email;
    temporaryInput.setAttribute("readonly", "");
    temporaryInput.style.position = "fixed";
    temporaryInput.style.top = "-1000px";
    temporaryInput.style.opacity = "0";
    document.body.append(temporaryInput);
    let copied = false;
    try {
      temporaryInput.select();
      copied = document.execCommand("copy");
    } finally {
      temporaryInput.remove();
      copyEmailButton.focus({ preventScroll: true });
    }

    if (!copied) {
      throw new Error("The browser could not copy the email address.");
    }
  };

  copyEmailButton.addEventListener("click", async () => {
    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(email);
        } catch {
          fallbackCopy();
        }
      } else {
        fallbackCopy();
      }

      copyEmailButton.textContent = "Copied!";
      copyEmailStatus.textContent = "Email copied to clipboard.";
    } catch (error) {
      copyEmailButton.textContent = "Copy email";
      copyEmailStatus.textContent = "Copy unavailable. You can select the email address above.";
      console.error("Could not copy the email address.", error);
    }

    window.clearTimeout(feedbackTimer);
    feedbackTimer = window.setTimeout(() => {
      copyEmailButton.textContent = "Copy email";
      copyEmailStatus.textContent = "";
    }, 2400);
  });
}

const logicSwitches = [...document.querySelectorAll(".logic-switch")];
const gateCards = [...document.querySelectorAll("[data-gate-card]")];

if (logicSwitches.length && gateCards.length) {
  const gateLabels = { and: "AND", or: "OR", not: "NOT" };
  const resetButtons = [...document.querySelectorAll("#reset-switches, #fallback-reset-switches")];
  const unlockAllButtons = [...document.querySelectorAll("#unlock-all, #fallback-unlock-all")];
  const initialSwitchStates = logicSwitches.map((switchButton) => ({
    switchButton,
    isOn: switchButton.getAttribute("aria-checked") === "true"
  }));

  const setSwitch = (switchButton, isOn) => {
    const gateName = gateLabels[switchButton.closest("[data-gate-card]").dataset.gateCard];
    const inputName = switchButton.dataset.input.toUpperCase();
    const value = isOn ? "1" : "0";
    switchButton.setAttribute("aria-checked", String(isOn));
    switchButton.setAttribute("aria-label", `${gateName} gate input ${inputName}, ${value}`);
    switchButton.querySelector(".switch-value").textContent = value;
  };

  const updateGates = (animateSections = false) => {
    gateCards.forEach((card) => {
      const gate = card.dataset.gateCard;
      const inputA = card.querySelector('[data-input="a"]').getAttribute("aria-checked") === "true";
      const inputBButton = card.querySelector('[data-input="b"]');
      const inputB = inputBButton ? inputBButton.getAttribute("aria-checked") === "true" : false;
      const isOn = gate === "and" ? inputA && inputB : gate === "or" ? inputA || inputB : !inputA;
      const output = isOn ? "1" : "0";
      const equation = gate === "not"
        ? `NOT ${inputA ? "1" : "0"} = ${output}`
        : `${inputA ? "1" : "0"} ${gateLabels[gate]} ${inputB ? "1" : "0"} = ${output}`;
      const section = document.getElementById(card.dataset.unlockTarget);

      card.classList.toggle("is-unlocked", isOn);
      card.querySelector("[data-gate-status]").textContent = isOn ? "Unlocked" : "Locked";
      card.querySelector("[data-gate-led]").classList.toggle("is-on", isOn);
      card.querySelector("[data-gate-output]").textContent = output;
      card.querySelector("[data-gate-equation]").textContent = equation;
      if (section) {
        if (isOn) {
          section.dataset.unlocked = "true";
        }

        if (section.dataset.gameNote === "true") {
          section.dataset.gameNoteUnlocked = String(section.dataset.unlocked === "true");
          if (section.dataset.gameNoteUnlocked === "true" && section.dataset.gameNoteOpen === "true" && section.hidden) {
            section.hidden = false;
            if (animateSections) {
              section.classList.add("is-revealed");
            }
          } else if ((section.dataset.gameNoteUnlocked !== "true" || section.dataset.gameNoteOpen !== "true") && !section.hidden) {
            section.hidden = true;
            section.classList.remove("is-revealed");
          }
        } else if (section.dataset.unlocked === "true" && section.hidden) {
          section.hidden = false;
          if (animateSections) {
            section.classList.add("is-revealed");
          }
        } else if (section.dataset.unlocked !== "true" && !section.hidden) {
          section.hidden = true;
          section.classList.remove("is-revealed");
        }
      }

      window.dispatchEvent(new CustomEvent("logic-lab:statechange", {
        detail: { gate, inputs: { a: inputA, b: inputB }, output: isOn }
      }));
    });
  };

  window.addEventListener("logic-lab:input", (event) => {
    const detail = event.detail;
    if (!detail || !["and", "or", "not"].includes(detail.gate) || !["a", "b"].includes(detail.input) || typeof detail.isOn !== "boolean") {
      return;
    }

    const card = gateCards.find((gateCard) => gateCard.dataset.gateCard === detail.gate);
    const switchButton = card?.querySelector(`[data-input="${detail.input}"]`);
    if (!switchButton) {
      return;
    }

    setSwitch(switchButton, detail.isOn);
    updateGates(true);
  });

  logicSwitches.forEach((switchButton) => {
    setSwitch(switchButton, switchButton.getAttribute("aria-checked") === "true");
    switchButton.addEventListener("click", () => {
      setSwitch(switchButton, switchButton.getAttribute("aria-checked") !== "true");
      updateGates(true);
    });
  });

  const unlockAll = () => {
    logicSwitches.forEach((switchButton) => {
      setSwitch(switchButton, switchButton.closest("[data-gate-card]").dataset.gateCard !== "not");
    });
    updateGates(true);
  };

  const resetSwitches = () => {
    initialSwitchStates.forEach(({ switchButton, isOn }) => setSwitch(switchButton, isOn));
    updateGates();
  };

  unlockAllButtons.forEach((button) => button.addEventListener("click", unlockAll));
  resetButtons.forEach((button) => button.addEventListener("click", resetSwitches));

  updateGates();
}