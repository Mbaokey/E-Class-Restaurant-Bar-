const SUPABASE_URL = "https://xgqnvseydmunlqtmjmjl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__x4QtJfkejZegucTb-sc6w_QJ8PUiVK";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const loginForm = document.getElementById("loginForm");
const loginStatus = document.getElementById("loginStatus");
const adminArea = document.getElementById("adminArea");
const adminReviews = document.getElementById("adminReviews");
const logoutButton = document.getElementById("logoutButton");

function showStatus(element, message, isError = false) {
  element.textContent = message;
  element.className = `form-status ${isError ? "error" : "success"}`;
}

function renderAdminReviews(reviews) {
  adminReviews.innerHTML = reviews.map(review => `
    <article class="review-card">
      <div class="review-card-header">
        <strong>${escapeHtml(review.name)}</strong>
        <span>${review.rating}/5 stars</span>
      </div>
      <p>${escapeHtml(review.review)}</p>
      <button class="btn btn-primary reply-toggle-button" type="button" data-review-id="${review.id}" style="display:flex!important;visibility:visible!important;opacity:1!important;width:100%;margin-top:18px;">
        Reply
      </button>
      <form class="owner-reply-form" data-review-id="${review.id}" hidden>
        <label for="reply-${review.id}">Your reply</label>
        <textarea id="reply-${review.id}" name="owner_reply" required>${escapeHtml(review.owner_reply || "")}</textarea>
        <button class="btn btn-primary" type="submit">Publish Reply</button>
        <div class="form-status reply-status" aria-live="polite"></div>
      </form>
      <button class="btn delete-review-button" type="button" data-review-id="${review.id}">
        Delete Review
      </button>
    </article>
  `).join("");

  document.querySelectorAll(".owner-reply-form").forEach(form => {
    form.addEventListener("submit", saveReply);
  });

  document.querySelectorAll(".reply-toggle-button").forEach(button => {
    button.addEventListener("click", toggleReplyForm);
  });

  document.querySelectorAll(".delete-review-button").forEach(button => {
    button.addEventListener("click", deleteReview);
  });
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function toggleReplyForm(event) {
  const button = event.currentTarget;
  const form = document.querySelector(
    `.owner-reply-form[data-review-id="${button.dataset.reviewId}"]`
  );

  form.hidden = !form.hidden;
  button.textContent = form.hidden ? "Reply" : "Cancel";
}

async function loadAdminReviews() {
  const { data, error } = await supabaseClient
    .from("reviews")
    .select("id,name,rating,review,owner_reply")
    .order("created_at", { ascending: false });

  if (error) {
    adminReviews.innerHTML = '<p class="reviews-empty reviews-error">Reviews could not be loaded.</p>';
    console.error("Admin reviews loading error:", error);
    return;
  }

  renderAdminReviews(data || []);
}

async function saveReply(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const status = form.querySelector(".reply-status");
  const reply = new FormData(form).get("owner_reply").trim();

  const { error } = await supabaseClient
    .from("reviews")
    .update({ owner_reply: reply, owner_reply_at: new Date().toISOString() })
    .eq("id", form.dataset.reviewId);

  if (error) {
    showStatus(status, error.message, true);
    console.error("Reply save error:", error);
    return;
  }

  showStatus(status, "Reply saved and published.");
}

async function deleteReview(event) {
  const button = event.currentTarget;

  if (!window.confirm("Delete this review permanently?")) {
    return;
  }

  button.disabled = true;

  const { error } = await supabaseClient
    .from("reviews")
    .delete()
    .eq("id", button.dataset.reviewId);

  if (error) {
    window.alert(error.message);
    console.error("Review delete error:", error);
    button.disabled = false;
    return;
  }

  await loadAdminReviews();
}

async function showAdmin(session) {
  loginForm.hidden = !session;
  adminArea.hidden = !session;

  if (session) {
    await loadAdminReviews();
  }
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const formData = new FormData(loginForm);
  const { error } = await supabaseClient.auth.signInWithPassword({
    email: formData.get("email"),
    password: formData.get("password")
  });

  if (error) {
    showStatus(loginStatus, error.message, true);
    return;
  }

  loginForm.reset();
  showStatus(loginStatus, "Signed in.");
});

logoutButton.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
});

supabaseClient.auth.onAuthStateChange((_event, session) => {
  showAdmin(session);
});
