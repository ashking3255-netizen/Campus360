import React, { useEffect, useState } from "react";

const features = [
    {
        title: "1. Student Management",
        description: "Manage student profiles and academic information."
    },
    {
        title: "2. Attendance Management",
        description: "Record and monitor student attendance."
    },
    {
        title: "3. Examination Management",
        description: "Manage examination marks and student results."
    }
];

function App() {
    const [activeFeature, setActiveFeature] = useState(null);
    const [showBackToTop, setShowBackToTop] = useState(false);

    useEffect(() => {
        const sections = document.querySelectorAll("main section");

        if (!("IntersectionObserver" in window)) {
            sections.forEach((section) => section.classList.add("is-visible"));
            return undefined;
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
        return () => sectionObserver.disconnect();
    }, []);

    useEffect(() => {
        const updateBackToTop = () => setShowBackToTop(window.scrollY > 300);

        window.addEventListener("scroll", updateBackToTop, { passive: true });
        updateBackToTop();

        return () => window.removeEventListener("scroll", updateBackToTop);
    }, []);

    return (
        <>
            <main className="container">
                <h1>Welcome to Campus360</h1>

                <section>
                    <h2>Student Management System</h2>
                    <p>
                        Campus360 is a web-based student management system
                        designed to manage student information, attendance,
                        examination results and academic records.
                    </p>
                </section>

                <section>
                    <h2>Our Features</h2>
                    <div className="feature-grid">
                        {features.map((feature, index) => (
                            <article
                                key={feature.title}
                                className={activeFeature === index ? "is-active" : ""}
                                tabIndex={0}
                                onClick={() => setActiveFeature(index)}
                                onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                        event.preventDefault();
                                        setActiveFeature(index);
                                    }
                                }}
                            >
                                <h3>{feature.title}</h3>
                                <p>{feature.description}</p>
                            </article>
                        ))}
                    </div>
                </section>

                <section className="developer">
                    <h2>About the Developer</h2>
                    <p><strong>Name:</strong> Aashish Jha</p>
                    <p><strong>Department:</strong> Electronics and Computer Engineering</p>
                </section>
            </main>

            <footer>
                <p>Copyright 2026 Campus360. All rights reserved.</p>
            </footer>

            <button
                type="button"
                className={`back-to-top${showBackToTop ? " is-visible" : ""}`}
                aria-label="Back to top"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
                ↑
            </button>
        </>
    );
}

export default App;
