(() => {
  const pin = "927";
  const accessKey = "satelius-project-progress-access";
  const gateShell = document.querySelector("#gateShell");
  const projectContent = document.querySelector("#projectContent");
  const pinForm = document.querySelector("#pinForm");
  const pinInput = document.querySelector("#pinInput");
  const pinStatus = document.querySelector("#pinStatus");
  const lockButton = document.querySelector("#lockButton");
  const redirect = new URLSearchParams(window.location.search).get("redirect");
  const redirectTargets = {
    "colive": "/colive-pages/",
    "colive-viewer": "/colive-pages/viewer.html",
    "colive-assets": "/colive-pages/selection.html",
    "colive-plan": "/colive-pages/selection.html?plan=g1",
    "genenv-r16-20261109": "./self-improving/genenv-r16-20261109/",
    "genenv-r16-20261109-reproduce": "./self-improving/genenv-r16-20261109/review/reproduce.html",
    "rsi-research": "./self-improving/rsi-research/",
    "arena-online-frame-inspector-2026-10-26": "./self-improving/arena-online-frame-inspector-2026-10-26/",
    "tactile-eta-reproduction": "./self-improving/tactile-eta-paper-companion/overview/",
    "tactile-eta-online": "./self-improving/tactile-eta-paper-companion/online/",
    "tactile-eta-paper-companion": "./self-improving/tactile-eta-paper-companion/",
    "meta-smooth-meeting-2026-10-20": "./self-improving/meta-smooth-meeting-2026-10-20/",
    "meta-smooth-success-2026-10-20": "./self-improving/meta-smooth-success-2026-10-20/",
    "tactile-rollouts-2026-10-05": "./self-improving/tactile-rollouts-2026-10-05/",
    "group-meeting-2026-09-21": "./self-improving/group-meeting-2026-09-21/",
    "group-meeting": "./self-improving/group-meeting/",
    "x2env": "./self-improving/x2env/",
    "self-improving-web": "./self-improving/web/",
    "self-improving-web-2": "./self-improving/web-2/",
    "harness-contract": "../harness-contract/",
    "harness-skill-walkthrough": "../harness-skill-walkthrough/",
    "stack-bowls-pi05": "../stack-bowls-pi05/",
  };

  const showProjects = () => {
    gateShell.hidden = true;
    projectContent.hidden = false;
    if (redirect && redirectTargets[redirect]) {
      window.location.replace(redirectTargets[redirect] + window.location.hash);
      return;
    }
    document.querySelector("#projects-title").focus?.();
  };

  const lockProjects = () => {
    sessionStorage.removeItem(accessKey);
    projectContent.hidden = true;
    gateShell.hidden = false;
    pinInput.value = "";
    pinStatus.textContent = "页面已锁定。";
    pinInput.focus();
  };

  if (sessionStorage.getItem(accessKey) === "granted") showProjects();

  pinForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (pinInput.value === pin) {
      sessionStorage.setItem(accessKey, "granted");
      pinStatus.textContent = "访问已授权。";
      showProjects();
      return;
    }
    pinStatus.textContent = "PIN 不正确，请重新输入。";
    pinInput.select();
  });

  lockButton.addEventListener("click", lockProjects);
})();
