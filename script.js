document.documentElement.classList.add("js-enabled");

function setupResponsiveLayout() {
    const mobileQuery = window.matchMedia("(max-width: 700px)");

    function updateViewportState(event) {
        document.body.dataset.viewport = event.matches ? "mobile" : "desktop";
    }

    updateViewportState(mobileQuery);
    mobileQuery.addEventListener("change", updateViewportState);
}

function setupSectionReveal() {
    const sections = document.querySelectorAll("section");

    if (!("IntersectionObserver" in window)) {
        sections.forEach((section) => section.classList.add("is-visible"));
        return;
    }

    const sectionObserver = new IntersectionObserver(
        (entries, observer) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.12 }
    );

    sections.forEach((section) => sectionObserver.observe(section));
}

function setupFeatureCards() {
    const featureCards = document.querySelectorAll(".feature-grid article");

    featureCards.forEach((card) => {
        card.setAttribute("tabindex", "0");

        card.addEventListener("click", () => {
            featureCards.forEach((item) => item.classList.remove("is-active"));
            card.classList.add("is-active");
        });

        card.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                card.click();
            }
        });
    });
}

function setupBackToTop() {
    const backToTop = document.createElement("button");
    backToTop.type = "button";
    backToTop.className = "back-to-top";
    backToTop.setAttribute("aria-label", "Back to top");
    backToTop.textContent = "\u2191";
    document.body.appendChild(backToTop);

    function updateBackToTop() {
        backToTop.classList.toggle("is-visible", window.scrollY > 300);
    }

    window.addEventListener("scroll", updateBackToTop, { passive: true });

    backToTop.addEventListener("click", () => {
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    });

    updateBackToTop();
}

function initCampus360() {
    setupResponsiveLayout();
    setupSectionReveal();
    setupFeatureCards();
    setupBackToTop();
}

initCampus360();
