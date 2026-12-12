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

/* MENU SEARCH */
const menuSearchForm = document.getElementById("menuSearchForm");
const menuSearchInput = document.getElementById("menuSearchInput");
const clearMenuSearch = document.getElementById("clearMenuSearch");
const menuSearchStatus = document.getElementById("menuSearchStatus");
const menuCategories = [...document.querySelectorAll(".menu-category")];

function filterMenu(query) {
  const normalizedQuery = query.trim().toLowerCase();
  let matchCount = 0;

  menuCategories.forEach(category => {
    const categoryName = category.querySelector(".category-heading-text h3").textContent.toLowerCase();
    const cards = [...category.querySelectorAll(".product-card")];
    let categoryMatches = 0;

    cards.forEach(card => {
      const cardText = card.textContent.toLowerCase();
      const matches = !normalizedQuery ||
        categoryName.includes(normalizedQuery) ||
        cardText.includes(normalizedQuery);

      card.hidden = !matches;
      if (matches) {
        categoryMatches += 1;
      }
    });

    const hasLoadedCards = cards.length > 0;
    category.hidden = Boolean(normalizedQuery) && hasLoadedCards && categoryMatches === 0;

    if (normalizedQuery && categoryMatches > 0) {
      category.open = true;
      matchCount += categoryMatches;
    }
  });

  clearMenuSearch.hidden = !normalizedQuery;

  if (!normalizedQuery) {
    menuSearchStatus.textContent = "";
  } else if (matchCount > 0) {
    menuSearchStatus.textContent = `${matchCount} matching item${matchCount === 1 ? "" : "s"} found.`;
  } else {
    menuSearchStatus.textContent = "No matching food or drink was found.";
  }
}

menuSearchForm.addEventListener("submit", event => {
  event.preventDefault();
  filterMenu(menuSearchInput.value);
});

menuSearchInput.addEventListener("input", () => {
  filterMenu(menuSearchInput.value);
});

clearMenuSearch.addEventListener("click", () => {
  menuSearchInput.value = "";
  filterMenu("");
  menuSearchInput.focus();
});

const menuObserver = new MutationObserver(() => {
  filterMenu(menuSearchInput.value);
});

document.querySelectorAll("[data-taa-products]").forEach(productArea => {
  menuObserver.observe(productArea, { childList: true, subtree: true });
});

/* SUPABASE CONFIGURATION */
const SUPABASE_URL = "https://xgqnvseydmunlqtmjmjl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__x4QtJfkejZegucTb-sc6w_QJ8PUiVK";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const cartItemsElement = document.getElementById("cartItems");
const cartTotalElement = document.getElementById("cartTotal");
const cartCountElement = document.querySelector("[data-taa-cart-count]");
const cartButton = document.querySelector("[data-taa-cart]");
let menuProducts = [];
let cartItems = [];

function formatProductPrice(price) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2
  }).format(Number(price));
}

function renderCart() {
  const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const total = cartItems.reduce((amount, item) => amount + item.price * item.quantity, 0);

  cartCountElement.textContent = itemCount;
  cartTotalElement.textContent = formatProductPrice(total);

  if (!cartItems.length) {
    cartItemsElement.innerHTML = '<p class="empty-cart">Your cart is empty. Add meals from our menu.</p>';
    return;
  }

  cartItemsElement.innerHTML = cartItems.map(item => `
    <article class="cart-item">
      <div>
        <h4>${escapeHtml(item.name)}</h4>
        <p>${formatProductPrice(item.price)} each · Subtotal ${formatProductPrice(item.price * item.quantity)}</p>
      </div>
      <div class="cart-controls">
        <button type="button" data-cart-action="decrease" data-product-id="${escapeHtml(item.id)}" aria-label="Decrease ${escapeHtml(item.name)} quantity">−</button>
        <span>${item.quantity}</span>
        <button type="button" data-cart-action="increase" data-product-id="${escapeHtml(item.id)}" aria-label="Increase ${escapeHtml(item.name)} quantity" ${item.quantity >= item.stock ? "disabled" : ""}>+</button>
        <button type="button" class="cart-remove" data-cart-action="remove" data-product-id="${escapeHtml(item.id)}">Remove</button>
      </div>
    </article>
  `).join("");
}

function addProductToCart(productId) {
  const product = menuProducts.find(item => String(item.id) === productId);
  if (!product || !product.is_available || Number(product.quantity) < 1) return;

  const cartItem = cartItems.find(item => String(item.id) === productId);
  if (cartItem) {
    if (cartItem.quantity >= Number(product.quantity)) return;
    cartItem.quantity += 1;
  } else {
    cartItems.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      quantity: 1,
      stock: Number(product.quantity)
    });
  }

  renderCart();
  renderMenuProducts(menuProducts);
}

cartItemsElement.addEventListener("click", event => {
  const button = event.target.closest("button[data-cart-action]");
  if (!button) return;

  const itemIndex = cartItems.findIndex(item => String(item.id) === button.dataset.productId);
  if (itemIndex < 0) return;

  const item = cartItems[itemIndex];
  if (button.dataset.cartAction === "increase" && item.quantity < item.stock) {
    item.quantity += 1;
  } else if (button.dataset.cartAction === "decrease") {
    item.quantity -= 1;
    if (item.quantity <= 0) cartItems.splice(itemIndex, 1);
  } else if (button.dataset.cartAction === "remove") {
    cartItems.splice(itemIndex, 1);
  }

  renderCart();
  renderMenuProducts(menuProducts);
});

cartButton.addEventListener("click", () => {
  document.getElementById("cart-area").scrollIntoView({ behavior: "smooth" });
});

function renderMenuProducts(products) {
  menuProducts = products;
  document.querySelectorAll("[data-taa-products]").forEach(area => {
    const categoryProducts = products.filter(product => product.category === area.dataset.taaGroup);
    if (!categoryProducts.length) {
      area.innerHTML = '<p class="reviews-empty">No items available in this category yet.</p>';
      return;
    }

    area.innerHTML = categoryProducts.map(product => `
      <article class="product-card">
        ${product.image_url ? `<img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" loading="lazy">` : ""}
        <div class="product-card-content">
          <h3>${escapeHtml(product.name)}</h3>
          ${product.description ? `<p>${escapeHtml(product.description)}</p>` : ""}
          <p class="product-price">${formatProductPrice(product.price)}</p>
          <p class="product-stock-status ${Number(product.quantity) > 0 ? "in-stock" : "out-of-stock"}">
            ${Number(product.quantity) > 0 ? "Available" : "Unavailable"}
          </p>
          <button type="button" class="add-to-cart-btn" data-add-product="${escapeHtml(product.id)}" ${Number(product.quantity) < 1 ? "disabled" : ""}>
            ${Number(product.quantity) < 1 ? "Unavailable" : "Add to Cart"}
          </button>
        </div>
      </article>
    `).join("");

    area.querySelectorAll("[data-add-product]").forEach(button => {
      button.addEventListener("click", () => addProductToCart(button.dataset.addProduct));
    });
  });
}

async function loadMenuProducts() {
  const { data, error } = await supabaseClient
    .from("products")
    .select("id,name,description,category,price,quantity,image_url,is_available")
    .eq("is_available", true)
    .order("name", { ascending: true });

  if (error) {
    console.error("Menu products loading error:", error);
    document.querySelectorAll("[data-taa-products]").forEach(area => {
      area.innerHTML = '<p class="reviews-empty reviews-error">Menu items could not be loaded. Please try again later.</p>';
    });
    menuSearchStatus.textContent = "The menu could not be loaded.";
    return;
  }

  renderMenuProducts(data || []);
}

renderCart();

const reviewsList = document.getElementById("reviewsList");
const reviewSummary = document.getElementById("reviewSummary");
const reviewSort = document.getElementById("reviewSort");
const reviewsActions = document.getElementById("reviewsActions");
const toggleReviewsButton = document.getElementById("toggleReviewsButton");
let currentReviews = [];
let showAllReviews = false;
const visibleReviewLimit = 6;

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function formatCustomerName(name) {
  return name
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, character => character.toUpperCase());
}

function renderReviewSummary(reviews) {
  if (!reviews.length) {
    reviewSummary.innerHTML = '<p class="reviews-empty">No ratings yet.</p>';
    return;
  }

  const average = reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
  const roundedAverage = average.toFixed(1);
  const fullStars = Math.round(average);
  const ratingRows = [5, 4, 3, 2, 1].map(rating => {
    const count = reviews.filter(review => review.rating === rating).length;
    const percentage = reviews.length ? Math.round((count / reviews.length) * 100) : 0;

    return `
      <div class="rating-bar-row">
        <span>${rating} ★</span>
        <div class="rating-bar" aria-hidden="true"><span style="width:${percentage}%"></span></div>
        <strong>${count}</strong>
      </div>
    `;
  }).join("");

  reviewSummary.innerHTML = `
    <div class="review-score">
      <span class="review-score-label">Overall rating</span>
      <strong>${roundedAverage}<small>/5</small></strong>
      <div class="review-stars" aria-label="${roundedAverage} out of 5 stars">
        ${"★".repeat(fullStars)}${"☆".repeat(5 - fullStars)}
      </div>
      <span>Based on ${reviews.length} verified review${reviews.length === 1 ? "" : "s"}</span>
    </div>
    <div class="rating-bars">${ratingRows}</div>
  `;
}

function renderReviews(reviews) {
  if (!reviews.length) {
    reviewsList.innerHTML = '<p class="reviews-empty">No reviews yet. Be the first to share your experience.</p>';
    reviewsActions.hidden = true;
    return;
  }

  const visibleReviews = showAllReviews ? reviews : reviews.slice(0, visibleReviewLimit);

  reviewsList.innerHTML = visibleReviews.map(review => {
    const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
    const date = new Date(review.created_at).toLocaleDateString("en-NG", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
    const reply = review.owner_reply
      ? `<div class="review-reply"><strong>E-Class Restaurant</strong><p>${escapeHtml(review.owner_reply)}</p></div>`
      : "";

    return `
      <article class="review-card">
        <div class="review-card-top">
          <div class="review-stars" aria-label="${review.rating} out of 5 stars">${stars}</div>
          <span class="verified-review-badge">Verified customer</span>
        </div>
        <p class="review-text">${escapeHtml(review.review)}</p>
        <div class="review-card-author">
          <strong>${escapeHtml(formatCustomerName(review.name))}</strong>
          <time datetime="${review.created_at}">${date}</time>
        </div>
        ${reply}
      </article>
    `;
  }).join("");

  reviewsActions.hidden = reviews.length <= visibleReviewLimit;
  toggleReviewsButton.textContent = showAllReviews ? "Show Less" : "See All Reviews";
}

function sortReviews(resetExpandedState = true) {
  const sortedReviews = [...currentReviews];
  if (resetExpandedState) {
    showAllReviews = false;
  }

  if (reviewSort.value === "highest") {
    sortedReviews.sort((first, second) => second.rating - first.rating);
  } else if (reviewSort.value === "lowest") {
    sortedReviews.sort((first, second) => first.rating - second.rating);
  } else {
    sortedReviews.sort((first, second) => new Date(second.created_at) - new Date(first.created_at));
  }

  renderReviews(sortedReviews);
}

async function loadReviews() {
  const { data, error } = await supabaseClient
    .from("reviews")
    .select("name,rating,review,status,created_at,owner_reply")
    .eq("status", "Approved")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    reviewSummary.innerHTML = '<p class="reviews-empty reviews-error">Ratings could not be loaded.</p>';
    reviewsList.innerHTML = '<p class="reviews-empty reviews-error">Reviews could not be loaded.</p>';
    console.error("Reviews loading error:", error);
    return;
  }

  currentReviews = data || [];
  renderReviewSummary(currentReviews);
  sortReviews();
}

reviewSort.addEventListener("change", () => sortReviews(true));
toggleReviewsButton.addEventListener("click", () => {
  showAllReviews = !showAllReviews;
  sortReviews(false);
});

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

const EMAILJS_PUBLIC_KEY = "YOUR_EMAILJS_PUBLIC_KEY";
const EMAILJS_SERVICE_ID = "YOUR_EMAILJS_SERVICE_ID";
const EMAILJS_TEMPLATE_ID = "YOUR_EMAILJS_TEMPLATE_ID";

emailjs.init(EMAILJS_PUBLIC_KEY);

async function sendContactEmail(formData) {
  await emailjs.send(
    EMAILJS_SERVICE_ID,
    EMAILJS_TEMPLATE_ID,
    {
      from_name: formData.get("name"),
      reply_to: formData.get("email"),
      subject: formData.get("subject"),
      message: formData.get("message"),
      to_email: "mbaokechukwu2017@gmail.com"
    }
  );
}

contactForm.addEventListener("submit", async event => {
  event.preventDefault();

  const button = contactForm.querySelector('button[type="submit"]');
  const originalText = button.textContent;
  const formData = new FormData(contactForm);
  const record = {
    name: String(formData.get("name") || "").trim(),
    email: String(formData.get("email") || "").trim(),
    subject: String(formData.get("subject") || "").trim(),
    message: String(formData.get("message") || "").trim(),
    status: "New message",
    created_at: new Date().toISOString()
  };

  button.disabled = true;
  button.textContent = "Sending...";
  contactStatus.textContent = "";
  contactStatus.className = "form-status";

  try {
    await sendContactEmail(formData);
    await saveToDatabase("messages", record);
    contactStatus.textContent = "Thank you. Your message has been sent successfully.";
    contactStatus.className = "form-status success";
    contactForm.reset();
  } catch (error) {
    console.error("Contact submission error:", error);
    contactStatus.textContent = error.message || "Your message could not be sent. Please try again.";
    contactStatus.className = "form-status error";
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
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

loadMenuProducts();
loadReviews();




