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

/* SUPABASE CONFIGURATION */
const SUPABASE_URL = "https://xgqnvseydmunlqtmjmjl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__x4QtJfkejZegucTb-sc6w_QJ8PUiVK";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const reviewsList = document.getElementById("reviewsList");
const reviewSummary = document.getElementById("reviewSummary");

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function renderReviews(reviews) {
  if (!reviews.length) {
    reviewSummary.innerHTML = "";
  } else {
    const average = reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
    const roundedAverage = average.toFixed(1);
    const ratingBars = [5, 4, 3, 2, 1].map(rating => {
      const count = reviews.filter(review => review.rating === rating).length;
      const percentage = Math.round((count / reviews.length) * 100);

      return `
        <div class="rating-bar-row">
          <span>${rating} ★</span>
          <div class="rating-bar"><span style="width:${percentage}%"></span></div>
          <strong>${count}</strong>
        </div>
      `;
    }).join("");

    reviewSummary.innerHTML = `
      <div class="review-score">
        <strong>${roundedAverage}</strong>
        <div class="review-stars" aria-label="${roundedAverage} out of 5 stars">
          ${"★".repeat(Math.round(average))}${"☆".repeat(5 - Math.round(average))}
        </div>
        <span>Based on ${reviews.length} review${reviews.length === 1 ? "" : "s"}</span>
      </div>
      <div class="rating-bars">${ratingBars}</div>
    `;
  }

  if (!reviews.length) {
    reviewsList.innerHTML = '<p class="reviews-empty">No reviews yet. Be the first to share your experience.</p>';
    return;
  }

  reviewsList.innerHTML = reviews.map(review => {
    const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
    const date = new Date(review.created_at).toLocaleDateString();
    const initial = escapeHtml(review.name.trim().charAt(0).toUpperCase());
    const reply = review.owner_reply
      ? `<div class="review-reply"><strong>E-Class Restaurant reply</strong><p>${escapeHtml(review.owner_reply)}</p></div>`
      : "";

    return `
      <article class="review-card">
        <div class="review-card-header">
          <div class="reviewer">
            <span class="reviewer-avatar">${initial}</span>
            <div>
              <strong>${escapeHtml(review.name)}</strong>
              <span>Customer review</span>
            </div>
          </div>
          <time datetime="${review.created_at}">${date}</time>
        </div>
        <div class="review-stars" aria-label="${review.rating} out of 5 stars">${stars}</div>
        <p>${escapeHtml(review.review)}</p>
        ${reply}
      </article>
    `;
  }).join("");
}

async function loadReviews() {
  const { data, error } = await supabaseClient
    .from("reviews")
    .select("name,rating,review,status,created_at,owner_reply")
    .eq("status", "Approved")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    reviewsList.innerHTML = '<p class="reviews-empty reviews-error">Reviews could not be loaded.</p>';
    console.error("Reviews loading error:", error);
    return;
  }

  renderReviews(data || []);
}

/* DATABASE HELPER */
async function saveToDatabase(collectionName, data) {
  const { error } = await supabaseClient
    .from(collectionName)
    .insert(data);

  if (error) {
    throw new Error(error.message);
  }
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
      created_at: new Date().toISOString()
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
      status: "Approved",
      created_at: new Date().toISOString()
    }),
    "Thank you! Your review has been published."
  );

  await loadReviews();
});

loadReviews();




