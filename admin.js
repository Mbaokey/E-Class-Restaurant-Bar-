const SUPABASE_URL = "https://xgqnvseydmunlqtmjmjl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable__x4QtJfkejZegucTb-sc6w_QJ8PUiVK";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const loginForm = document.getElementById("loginForm");
const loginStatus = document.getElementById("loginStatus");
const adminPassword = document.getElementById("adminPassword");
const toggleAdminPassword = document.getElementById("toggleAdminPassword");
const adminArea = document.getElementById("adminArea");
const adminReviews = document.getElementById("adminReviews");
const logoutButton = document.getElementById("logoutButton");
const productForm = document.getElementById("productForm");
const productStatus = document.getElementById("productStatus");
const adminProducts = document.getElementById("adminProducts");
const adminProductSearchForm = document.getElementById("adminProductSearchForm");
const adminProductSearch = document.getElementById("adminProductSearch");
const clearAdminProductSearch = document.getElementById("clearAdminProductSearch");
const adminReviewStatus = document.getElementById("adminReviewStatus");
const refreshAdminReviewsButton = document.getElementById("refreshAdminReviews");
const saveProductButton = document.getElementById("saveProductButton");
const cancelProductEdit = document.getElementById("cancelProductEdit");
const adminOrders = document.getElementById("adminOrders");
const adminOrderStatus = document.getElementById("adminOrderStatus");
const refreshAdminOrdersButton = document.getElementById("refreshAdminOrders");
const productImageBucket = "product-images";
let adminProductRecords = [];
let ordersChannel = null;

function showStatus(element, message, isError = false) {
  element.textContent = message;
  element.className = `form-status ${isError ? "error" : "success"}`;
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value == null ? "" : String(value);
  return element.innerHTML.replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function showProductError(message) {
  adminProducts.innerHTML = "";
  const error = document.createElement("p");
  error.className = "reviews-empty reviews-error";
  error.textContent = message;
  adminProducts.append(error);
}

function renderAdminProducts() {
  const query = adminProductSearch.value.trim().toLowerCase();
  const products = adminProductRecords.filter(product => {
    const available = product.is_available && Number(product.quantity) > 0;
    const searchableText = [
      product.name,
      product.category,
      product.description,
      product.price,
      product.quantity,
      available ? "available" : "unavailable"
    ].join(" ").toLowerCase();
    return searchableText.includes(query);
  });

  if (!adminProductRecords.length) {
    adminProducts.innerHTML = '<p class="reviews-empty">No products yet. Use the form above to add your first menu item.</p>';
    return;
  }

  if (!products.length) {
    adminProducts.innerHTML = '<p class="reviews-empty">No products match your search.</p>';
    return;
  }

  adminProducts.innerHTML = products.map(product => `
    <article class="admin-product-card">
      ${product.image_url ? `<img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.name)}" loading="lazy">` : ""}
      <div class="admin-product-details">
        <div class="admin-product-title">
          <h3>${escapeHtml(product.name)}</h3>
          <span class="product-price">₦${Number(product.price).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        <p>${escapeHtml(product.category)} · Quantity: ${Number(product.quantity)} · ${product.is_available && Number(product.quantity) > 0 ? "Available" : "Unavailable"}</p>
        <p>${escapeHtml(product.description || "")}</p>
        <div class="admin-product-actions">
          <button class="btn btn-outline-blue edit-product-button" type="button" data-product-id="${escapeHtml(product.id)}">Edit</button>
          <button class="btn delete-review-button delete-product-button" type="button" data-product-id="${escapeHtml(product.id)}">Remove</button>
        </div>
      </div>
    </article>
  `).join("");

  adminProducts.querySelectorAll(".edit-product-button").forEach(button => {
    button.addEventListener("click", () => editProduct(button.dataset.productId, adminProductRecords));
  });
  adminProducts.querySelectorAll(".delete-product-button").forEach(button => {
    button.addEventListener("click", deleteProduct);
  });
}

async function loadAdminProducts() {
  adminProducts.innerHTML = '<p class="reviews-empty">Loading products...</p>';
  const { data, error } = await supabaseClient
    .from("products")
    .select("id,name,description,category,price,quantity,image_url,is_available")
    .order("category", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    console.error("Admin products loading error:", error);
    showProductError(`Products could not be loaded: ${error.message}`);
    return;
  }

  adminProductRecords = data || [];
  renderAdminProducts();
}

function resetProductForm() {
  productForm.reset();
  document.getElementById("productId").value = "";
  document.getElementById("productQuantity").value = "0";
  document.getElementById("productAvailable").checked = true;
  saveProductButton.textContent = "Add Product";
  cancelProductEdit.hidden = true;
  productStatus.textContent = "";
  productStatus.className = "form-status";
}

function editProduct(productId, products) {
  const product = products.find(item => String(item.id) === productId);
  if (!product) {
    showStatus(productStatus, "That product could not be found. Refresh the list and try again.", true);
    return;
  }

  document.getElementById("productId").value = product.id;
  document.getElementById("productName").value = product.name;
  document.getElementById("productCategory").value = product.category;
  document.getElementById("productPrice").value = product.price;
  document.getElementById("productQuantity").value = product.quantity;
  document.getElementById("productDescription").value = product.description || "";
  document.getElementById("productAvailable").checked = product.is_available;
  document.getElementById("productImage").value = "";
  saveProductButton.textContent = "Save Changes";
  cancelProductEdit.hidden = false;
  productStatus.textContent = product.image_url ? "Leave the picture field empty to keep the current picture." : "";
  productStatus.className = "form-status";
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function getStoragePath(imageUrl) {
  const { data } = supabaseClient.storage.from(productImageBucket).getPublicUrl("");
  const publicRoot = data.publicUrl.replace(/\/$/, "");
  if (!imageUrl || !imageUrl.startsWith(`${publicRoot}/`)) {
    return null;
  }
  return imageUrl.slice(publicRoot.length + 1).split("?")[0].split("/").map(decodeURIComponent).join("/");
}

async function uploadProductImage(file) {
  if (!file) return null;
  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowedTypes.includes(file.type)) {
    throw new Error("Choose a JPG, PNG, WebP or GIF image.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Product pictures must be 5 MB or smaller.");
  }

  const extension = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const imagePath = `${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  const { error } = await supabaseClient.storage
    .from(productImageBucket)
    .upload(imagePath, file, { cacheControl: "3600", upsert: false, contentType: file.type });

  if (error) throw new Error(error.message);
  const { data } = supabaseClient.storage.from(productImageBucket).getPublicUrl(imagePath);
  return { imageUrl: data.publicUrl, imagePath };
}

async function saveProduct(event) {
  event.preventDefault();
  const formData = new FormData(productForm);
  const productId = String(formData.get("id") || "");
  const saveButtonText = saveProductButton.textContent;
  saveProductButton.disabled = true;
  saveProductButton.textContent = productId ? "Saving..." : "Adding...";
  productStatus.textContent = "";
  productStatus.className = "form-status";

  let uploadedImage = null;
  let previousImageUrl = null;
  try {
    const quantity = Number(formData.get("quantity"));
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new Error("Quantity must be a whole number of zero or more.");
    }

    if (productId) {
      const { data, error } = await supabaseClient
        .from("products")
        .select("image_url")
        .eq("id", productId)
        .single();
      if (error) throw new Error(error.message);
      previousImageUrl = data.image_url;
    }

    const imageFile = formData.get("image");
    if (imageFile && imageFile.size) {
      uploadedImage = await uploadProductImage(imageFile);
    }

    const record = {
      name: String(formData.get("name") || "").trim(),
      description: String(formData.get("description") || "").trim(),
      category: String(formData.get("category") || "").trim(),
      price: Number(formData.get("price")),
      quantity,
      is_available: formData.get("is_available") === "on"
    };
    if (uploadedImage) record.image_url = uploadedImage.imageUrl;

    const result = productId
      ? await supabaseClient.from("products").update({ ...record, updated_at: new Date().toISOString() }).eq("id", productId)
      : await supabaseClient.from("products").insert(record);

    if (result.error) throw new Error(result.error.message);
    resetProductForm();
    showStatus(productStatus, productId ? "Product updated and published to the menu." : "Product added and published to the menu.");
    await loadAdminProducts();

    if (uploadedImage && productId) {
      const oldPath = getStoragePath(previousImageUrl);
      if (oldPath && oldPath !== uploadedImage.imagePath) {
        const { error: removeError } = await supabaseClient.storage.from(productImageBucket).remove([oldPath]);
        if (removeError) console.error("Old product image cleanup error:", removeError);
      }
    }
  } catch (error) {
    if (uploadedImage) {
      const { error: cleanupError } = await supabaseClient.storage.from(productImageBucket).remove([uploadedImage.imagePath]);
      if (cleanupError) console.error("Unpublished product image cleanup error:", cleanupError);
    }
    console.error("Product save error:", error);
    showStatus(productStatus, error.message || "The product could not be saved.", true);
  } finally {
    saveProductButton.disabled = false;
    if (saveProductButton.textContent === "Adding..." || saveProductButton.textContent === "Saving...") {
      saveProductButton.textContent = saveButtonText;
    }
  }
}

async function deleteProduct(event) {
  const button = event.currentTarget;
  if (!window.confirm("Remove this product from the website menu?")) return;
  button.disabled = true;

  const { data: product, error: loadError } = await supabaseClient
    .from("products")
    .select("image_url")
    .eq("id", button.dataset.productId)
    .single();
  if (loadError) {
    window.alert(`Product could not be loaded: ${loadError.message}`);
    button.disabled = false;
    return;
  }

  const { error } = await supabaseClient.from("products").delete().eq("id", button.dataset.productId);
  if (error) {
    window.alert(`Product could not be removed: ${error.message}`);
    console.error("Product delete error:", error);
    button.disabled = false;
    return;
  }

  const imagePath = getStoragePath(product.image_url);
  if (imagePath) {
    const { error: imageError } = await supabaseClient.storage.from(productImageBucket).remove([imagePath]);
    if (imageError) console.error("Product image cleanup error:", imageError);
  }
  await loadAdminProducts();
}

function renderAdminReviews(reviews) {
  if (!reviews.length) {
    adminReviews.innerHTML = '<p class="reviews-empty">No reviews are waiting for a reply.</p>';
    return;
  }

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

  const pendingReviews = (data || []).filter(review => !String(review.owner_reply || "").trim());
  renderAdminReviews(pendingReviews);
}

async function saveReply(event) {
  event.preventDefault();

  const form = event.currentTarget;
  const status = form.querySelector(".reply-status");
  const reply = String(new FormData(form).get("owner_reply") || "").trim();

  if (!reply) {
    showStatus(status, "Enter a reply before publishing.", true);
    return;
  }

  const { error } = await supabaseClient
    .from("reviews")
    .update({ owner_reply: reply, owner_reply_at: new Date().toISOString() })
    .eq("id", form.dataset.reviewId);

  if (error) {
    showStatus(status, error.message, true);
    console.error("Reply save error:", error);
    return;
  }

  showStatus(adminReviewStatus, "Reply published. This review was removed from the waiting list.");
  await loadAdminReviews();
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

function renderAdminOrders(orders) {
  const activeOrders = orders.filter(order => order.status !== "Completed");
  if (!activeOrders.length) {
    adminOrders.innerHTML = orders.length
      ? '<p class="reviews-empty">No active orders. Completed orders remain saved in the database.</p>'
      : '<p class="reviews-empty">No customer orders have been placed yet.</p>';
    return;
  }

  adminOrders.innerHTML = activeOrders.map(order => {
    const items = (order.items || []).map(item =>
      `<li>${escapeHtml(item.name)} × ${Number(item.quantity)} — ${formatAdminCurrency(item.price * item.quantity)}</li>`
    ).join("");
    const date = new Date(order.created_at).toLocaleString("en-NG", {
      dateStyle: "medium",
      timeStyle: "short"
    });

    return `
      <article class="admin-order-card">
        <div class="admin-order-heading">
          <div>
            <h3>ECL-${escapeHtml(String(order.id).slice(0, 8).toUpperCase())}</h3>
            <small>${escapeHtml(date)}</small>
          </div>
          <strong>${formatAdminCurrency(order.total)}</strong>
        </div>
        <p><strong>${escapeHtml(order.customer_name)}</strong> · ${escapeHtml(order.customer_phone)}</p>
        <p>${escapeHtml(order.delivery_address)}</p>
        ${order.notes ? `<p><strong>Notes:</strong> ${escapeHtml(order.notes)}</p>` : ""}
        <ul>${items}</ul>
        <label>
          Order status
          <select class="order-status-select" data-order-id="${escapeHtml(order.id)}">
            ${["New", "Confirmed", "Preparing", "Out for delivery", "Completed", "Cancelled"].map(status =>
              `<option value="${status}" ${order.status === status ? "selected" : ""}>${status}</option>`
            ).join("")}
          </select>
        </label>
      </article>
    `;
  }).join("");

  adminOrders.querySelectorAll(".order-status-select").forEach(select => {
    select.addEventListener("change", updateOrderStatus);
  });
}

function formatAdminCurrency(value) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2
  }).format(Number(value));
}

async function loadAdminOrders() {
  adminOrders.innerHTML = '<p class="reviews-empty">Loading orders...</p>';
  const { data, error } = await supabaseClient
    .from("orders")
    .select("id,customer_name,customer_phone,delivery_address,notes,items,total,status,created_at")
    .order("created_at", { ascending: false });

  if (error) {
    adminOrders.innerHTML = '<p class="reviews-empty reviews-error">Orders could not be loaded.</p>';
    console.error("Admin orders loading error:", error);
    return;
  }

  const orders = data || [];
  renderAdminOrders(orders);
}

async function updateOrderStatus(event) {
  const select = event.currentTarget;
  select.disabled = true;
  const { error } = await supabaseClient
    .from("orders")
    .update({ status: select.value, updated_at: new Date().toISOString() })
    .eq("id", select.dataset.orderId);

  if (error) {
    showStatus(adminOrderStatus, error.message, true);
    console.error("Order status update error:", error);
  } else {
    showStatus(adminOrderStatus, "Order status updated.");
  }
  await loadAdminOrders();
}

function subscribeToOrders() {
  if (ordersChannel) return;
  ordersChannel = supabaseClient
    .channel("admin-orders")
    .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, loadAdminOrders)
    .subscribe();
}

async function showAdmin(session) {
  if (!session) {
    loginForm.hidden = false;
    adminArea.hidden = true;
    if (ordersChannel) {
      await ordersChannel.unsubscribe();
      ordersChannel = null;
    }
    return;
  }

  const { data: isAdmin, error: adminError } = await supabaseClient.rpc("is_admin");
  if (adminError || !isAdmin) {
    await supabaseClient.auth.signOut();
    loginForm.hidden = false;
    adminArea.hidden = true;
    showStatus(loginStatus, adminError ? adminError.message : "This account is not authorized for admin access.", true);
    return;
  }

  loginForm.hidden = true;
  adminArea.hidden = false;
  await Promise.all([loadAdminReviews(), loadAdminProducts(), loadAdminOrders()]);
  subscribeToOrders();
}

productForm.addEventListener("submit", saveProduct);
cancelProductEdit.addEventListener("click", resetProductForm);
refreshAdminReviewsButton.addEventListener("click", loadAdminReviews);
adminProductSearchForm.addEventListener("submit", event => {
  event.preventDefault();
  renderAdminProducts();
});
adminProductSearch.addEventListener("input", renderAdminProducts);
clearAdminProductSearch.addEventListener("click", () => {
  adminProductSearch.value = "";
  renderAdminProducts();
  adminProductSearch.focus();
});
refreshAdminOrdersButton.addEventListener("click", loadAdminOrders);

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const formData = new FormData(loginForm);
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: formData.get("email"),
    password: formData.get("password")
  });

  if (error) {
    showStatus(loginStatus, error.message, true);
    return;
  }

  const { data: isAdmin, error: adminError } = await supabaseClient.rpc("is_admin");
  if (adminError || !isAdmin) {
    await supabaseClient.auth.signOut();
    showStatus(loginStatus, adminError ? adminError.message : "This account is not authorized for admin access.", true);
    return;
  }

  loginForm.reset();
  adminPassword.type = "password";
  toggleAdminPassword.textContent = "Show";
  toggleAdminPassword.setAttribute("aria-label", "Show password");
  toggleAdminPassword.setAttribute("aria-pressed", "false");
  showStatus(loginStatus, "Signed in.");
});

toggleAdminPassword.addEventListener("click", () => {
  const showPassword = adminPassword.type === "password";
  adminPassword.type = showPassword ? "text" : "password";
  toggleAdminPassword.textContent = showPassword ? "Hide" : "Show";
  toggleAdminPassword.setAttribute("aria-label", `${showPassword ? "Hide" : "Show"} password`);
  toggleAdminPassword.setAttribute("aria-pressed", String(showPassword));
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  const { error } = await supabaseClient.auth.signOut();
  logoutButton.disabled = false;

  if (error) {
    console.error("Sign out error:", error);
    showStatus(loginStatus, error.message, true);
    return;
  }

  showStatus(loginStatus, "Signed out.");
});

async function initializeAdmin() {
  loginForm.hidden = false;
  adminArea.hidden = true;

  const { data, error } = await supabaseClient.auth.getSession();
  if (error) {
    console.error("Admin session check error:", error);
    showStatus(loginStatus, error.message, true);
    return;
  }

  await showAdmin(data.session);
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    showAdmin(session);
  });
}

initializeAdmin();
