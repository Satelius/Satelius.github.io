(() => {
  const switcher = document.querySelector(".switcher");
  const buttons = [...switcher.querySelectorAll("button")];
  const figures = buttons.map((button) => document.getElementById(button.getAttribute("aria-controls")));

  function selectFigure(index) {
    buttons.forEach((button, position) => {
      button.setAttribute("aria-pressed", String(position === index));
      figures[position].hidden = position !== index;
    });
  }

  buttons.forEach((button, index) => {
    button.addEventListener("click", () => selectFigure(index));
  });

  switcher.addEventListener("keydown", (event) => {
    const current = buttons.indexOf(event.target);
    const target = {
      ArrowLeft: (current + buttons.length - 1) % buttons.length,
      ArrowRight: (current + 1) % buttons.length,
      Home: 0,
      End: buttons.length - 1
    }[event.key];

    if (target === undefined) return;
    event.preventDefault();
    buttons[target].focus();
    selectFigure(target);
  });

  selectFigure(0);
  switcher.hidden = false;
})();
