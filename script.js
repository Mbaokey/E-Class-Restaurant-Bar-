/* HERO TYPEWRITER: */
(function startHeroTypewriter(){
  const firstLine = document.getElementById("heroTypingFirst");
  const secondLine = document.getElementById("heroTypingSecond");
  if (!firstLine || !secondLine) return;

  const firstText = "Great Food.";
  const secondText = "Great Moments.";
  const reducedMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reducedMotion) {
    firstLine.textContent = firstText;
    secondLine.textContent = secondText;
    return;
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function typeText(element, text, speed) {
    for (let i = 1; i <= text.length; i++) {
      element.textContent = text.slice(0, i);
      await wait(speed);
    }
  }

  async function eraseText(element, speed) {
    const text = element.textContent;
    for (let i = text.length; i >= 0; i--) {
      element.textContent = text.slice(0, i);
      await wait(speed);
    }
  }

  async function runTypingLoop() {
    while (true) {
      await typeText(firstLine, firstText, 105);
      await wait(220);
      await typeText(secondLine, secondText, 105);
      await wait(1900);
      await eraseText(secondLine, 55);
      await eraseText(firstLine, 55);
      await wait(450);
    }
  }

  runTypingLoop();
})();

/* MOBILE NAVIGATION */
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

menuToggle.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.textContent = isOpen ? "✕" : "☰";
});

document.querySelectorAll(".nav-links a").forEach(link => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  });
});

/* FAQ ACCORDION */
document.querySelectorAll(".faq-question").forEach(button => {
  button.addEventListener("click", () => {
    button.closest(".faq-item").classList.toggle("active");
  });
});

/* SCROLL REVEAL */
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, {threshold: 0.12});

  document.querySelectorAll(".reveal").forEach(element => {
    revealObserver.observe(element);
  });
} else {
  document.querySelectorAll(".reveal").forEach(element => element.classList.add("visible"));
}

/* FOOTER YEAR */
document.getElementById("currentYear").textContent = new Date().getFullYear();

/* DATABASE HELPER */
async function saveToDatabase(collectionName, data) {
  if (!window.TAADB || typeof TAADB.collection !== "function") {
    throw new Error("The database service is not available. Please check your platform setup.");
  }

  const collection = TAADB.collection(collectionName);

  if (!collection || typeof collection.add !== "function") {
    throw new Error("The " + collectionName + " collection is not configured for submissions.");
  }

  return await collection.add(data);
}

/* FORM SUBMISSION HELPER */
async function submitDatabaseForm(form, statusElement, collectionName, buildRecord, successMessage) {
  const button = form.querySelector('button[type="submit"]');
  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Submitting...";
  statusElement.textContent = "";
  statusElement.className = "form-status";

  try {
    const record = buildRecord(new FormData(form));
    await saveToDatabase(collectionName, record);
    statusElement.textContent = successMessage;
    statusElement.className = "form-status success";
    form.reset();
  } catch (error) {
    console.error(collectionName + " submission error:", error);
    statusElement.textContent = error.message || "Your submission could not be completed. Please try again.";
    statusElement.className = "form-status error";
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

/* CONTACT FORM */
const contactForm = document.getElementById("contactForm");
const contactStatus = document.getElementById("contactStatus");

contactForm.addEventListener("submit", async event => {
  event.preventDefault();

  await submitDatabaseForm(
    contactForm,
    contactStatus,
    "messages",
    formData => ({
      name: String(formData.get("name") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      subject: String(formData.get("subject") || "").trim(),
      message: String(formData.get("message") || "").trim(),
      status: "New message",
      createdAt: new Date().toISOString()
    }),
    "Thank you. Your message has been sent successfully."
  );
});

/* CUSTOMER REVIEW FORM */
const reviewForm = document.getElementById("reviewForm");
const reviewStatus = document.getElementById("reviewStatus");

reviewForm.addEventListener("submit", async event => {
  event.preventDefault();

  const rating = reviewForm.querySelector('input[name="rating"]:checked');

  if (!rating) {
    reviewStatus.textContent = "Please select a star rating before submitting.";
    reviewStatus.className = "form-status error";
    return;
  }

  await submitDatabaseForm(
    reviewForm,
    reviewStatus,
    "reviews",
    formData => ({
      name: String(formData.get("name") || "").trim(),
      rating: Number(formData.get("rating")),
      review: String(formData.get("review") || "").trim(),
      status: "Pending review",
      createdAt: new Date().toISOString()
    }),
    "Thank you for sharing your experience. Your review has been submitted for approval."
  );
});




