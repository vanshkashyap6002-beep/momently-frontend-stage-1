/* ============================================================================
   Momently Stage 1 — templates.js
   Renders the read-only template catalog. Used on TWO pages:
   - index.html:     #featured-templates-grid  (three featured designs)
   - templates.html: #marketplace-grid + filters sidebar + search + preview modal

   Template data comes from:
   PostgreSQL → /api/templates → this file
   ========================================================================== */

(function () {
  "use strict";

  const {
    apiFetch,
    escapeHtml,
    formatCurrency,
    currentUser
  } = window.Momently;

  const snapshot = JSON.parse(document.getElementById("catalogue-data")?.textContent || "[]");
  let previewTrigger = null;
  const lockerEnabled = false; // Replaced only in enabled builds.
  const useLabel = slug => lockerEnabled && slug === 'the-locker' ? 'Try Demo' : 'Use Template';

  function closePreview(modal) {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    if (previewTrigger && previewTrigger.isConnected) previewTrigger.focus();
    previewTrigger = null;
  }


  // ------------------------------------------------------------------
  // Template image
  // ------------------------------------------------------------------

  const capturedDesigns = new Set([
    "the-little-box", "the-bloom", "a-diya-for-you", "the-unfolding",
    "the-receipt-of-us", "winter-album", "summer-album",
    "autumn-album-golden-hours", "house-of-us-3d"
  ]);

  function capturedPreview(slug) {
    if (slug === "the-gift-you-almost-forgot") return "/assets/template-previews/christmas.webp";
    if (slug === "the-locker") return "/assets/homepage-design/the-locker.webp";
    return capturedDesigns.has(slug) ? `/assets/template-previews/${slug}.webp` : "";
  }

  function templateImageUrl(t) {
    const value = String(t.previewImageUrl || "").trim();
    const fallback = capturedPreview(t.slug);
    if (!value) return fallback;
    try {
      const url = new URL(value, window.Momently.apiUrl("/"));
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return fallback;
      // The legacy API generates random stock photos from the experience URL.
      // These are not template artwork; show an honest fallback instead.
      if (url.hostname === "picsum.photos" && url.pathname.startsWith("/seed/")) return fallback;
      return url.href;
    } catch {
      return fallback;
    }
  }

  // Capture image events before cards are inserted, including cached images.
  document.addEventListener("load", (event) => {
    if (event.target.matches?.("[data-template-artwork]")) {
      event.target.closest(".template-artwork")?.classList.add("has-artwork");
    }
  }, true);
  document.addEventListener("error", (event) => {
    if (event.target.matches?.("[data-template-artwork]")) {
      event.target.closest(".template-artwork")?.classList.remove("has-artwork");
      const fallback = capturedPreview(event.target.dataset.templateArtwork);
      if (fallback && event.target.getAttribute("src") !== fallback) event.target.src = fallback;
    }
  }, true);


  // ------------------------------------------------------------------
  // Template card
  // ------------------------------------------------------------------

  function designPreviewUrl(template) {
    if (lockerEnabled && template.slug === 'the-locker') return '/studio';
    try {
      const url = new URL(template.previewSeed);
      if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch {
      // A template can be listed before it has a public demo.
    }
    return "";
  }

  function renderTemplateCard(
    t,
    { showPreview = false } = {}
  ) {
    const previewUrl = designPreviewUrl(t);
    return `
      <article class="template-card">

        <div class="template-card-media template-artwork">
          <span class="template-image-fallback">Preview image unavailable</span>

          <img
            ${templateImageUrl(t) ? `src="${escapeHtml(templateImageUrl(t))}"` : ""}
            data-template-artwork="${escapeHtml(t.slug)}"
            alt="Preview of ${escapeHtml(t.name)}" width="600" height="450"
            loading="lazy"
          >

          <span class="template-badge">
            ${escapeHtml(t.occasion || "")}
          </span>

          <span class="template-price">
            ${t.offerPercent ? `<del>${formatCurrency(t.price)}</del> <strong>${formatCurrency(t.price*(100-t.offerPercent)/100)}</strong> · ${Number(t.offerPercent)}% off` : formatCurrency(t.price || 0)}
          </span>
          ${previewUrl ? `<a class="template-design-link" href="${previewUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer">
            <span class="visually-hidden">Preview ${escapeHtml(t.name)} design (opens in a new tab)</span>
          </a>` : ""}

        </div>

        <div class="template-card-body">

          <h3>
            ${showPreview && snapshot.some(row => row.slug === t.slug) ? `<a href="/templates/${encodeURIComponent(t.slug)}">${escapeHtml(t.name)}</a>` : escapeHtml(t.name || "")}
          </h3>

          <p class="template-card-meta">
            ${escapeHtml(t.theme || "")}
            ${
              t.theme && t.style
                ? " · "
                : ""
            }
            ${escapeHtml(t.style || "")}
          </p>

          <p class="template-card-description">${escapeHtml(t.shortDescription || "")}</p>

          <div class="template-card-actions">

            ${
              showPreview
                ? `
                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    data-preview-template="${escapeHtml(
                      t.slug
                    )}"
                  >
                    Preview Template
                  </button>
                `
                : ""
            }

            <button
              type="button"
              class="btn btn-primary btn-sm"
              data-use-template="${escapeHtml(
                t.slug
              )}"
            >
              ${useLabel(t.slug)}
            </button>

          </div>

        </div>

      </article>
    `;
  }


  // ------------------------------------------------------------------
  // Use Template
  // ------------------------------------------------------------------

  async function handleUseTemplate(slug) {
    if (lockerEnabled && slug === 'the-locker') return location.assign('/studio');
    const user = await currentUser();

    const nextUrl =
      `/create-memory?template=${encodeURIComponent(
        slug
      )}`;

    window.location.href = user
      ? nextUrl
      : `/login?next=${encodeURIComponent(
          nextUrl
        )}`;
  }


  // ------------------------------------------------------------------
  // Card actions
  // ------------------------------------------------------------------

  function wireCardActions(container) {
    container.addEventListener(
      "click",
      (e) => {

        const useBtn =
          e.target.closest(
            "[data-use-template]"
          );

        if (useBtn) {
          return handleUseTemplate(
            useBtn.dataset.useTemplate
          );
        }


        const previewBtn =
          e.target.closest(
            "[data-preview-template]"
          );

        if (previewBtn) {
          return openPreview(
            previewBtn.dataset.previewTemplate,
            previewBtn
          );
        }

      }
    );
  }


  // ------------------------------------------------------------------
  // Homepage featured templates
  // ------------------------------------------------------------------

  function updatePriceAnswer(min, max) {
    const answer = document.getElementById("catalogue-faq-price");
    const schema = document.getElementById("homepage-schema");
    if (!answer || !schema) return;
    const graph = JSON.parse(schema.textContent);
    const faq = graph["@graph"].find(item => item["@type"] === "FAQPage");
    const question = faq.mainEntity.find(item => item.name === answer.previousElementSibling.textContent);
    const amount = n => "₹" + n.toLocaleString("en-IN");
    const message = min === max
      ? "Templates currently cost " + amount(min) + " each, paid once."
      : "Prices currently range from " + amount(min) + " to " + amount(max) + " per template, paid once.";
    answer.textContent = message;
    question.acceptedAnswer.text = message;
    schema.textContent = JSON.stringify(graph);
  }

  async function initFeaturedGrid() {

    const grid =
      document.getElementById(
        "featured-templates-grid"
      );

    if (!grid) {
      return;
    }

    wireCardActions(grid);

    try {

      const { templates } =
        await apiFetch(
          "/api/templates"
        );

      const prices = templates.map(t => t.price)
        .filter(p => (typeof p === "number" || (typeof p === "string" && p.trim())) && Number.isFinite(Number(p)) && Number(p) >= 0)
        .map(Number);
      const priceLabel = document.getElementById("catalogue-price");
      if (priceLabel && prices.length) {
        const min = Math.min(...prices);
        const max = Math.max(...prices);
        priceLabel.textContent = min === max ? formatCurrency(min) : `${formatCurrency(min)}–${formatCurrency(max)}`;
        updatePriceAnswer(min, max);
      }

      const preferred = ["the-locker", "the-bloom", "the-receipt-of-us"];
      const featured = preferred.map(slug => templates.find(t => t.slug === slug)).filter(Boolean);
      const remaining = templates.filter(t => !preferred.includes(t.slug));
      grid.innerHTML =
        featured.concat(remaining)
          .slice(0, 3)
          .map((t) =>
            renderTemplateCard(t)
          )
          .join("");
      grid.dispatchEvent(new CustomEvent("chermo:catalogue", { detail: templates }));

    } catch {
      // Keep the static catalogue available when the request fails.
    }
  }


  // ------------------------------------------------------------------
  // Full marketplace
  // ------------------------------------------------------------------

  let allTemplates = [];

  let activeFilters = {
    occasion: null,
    search: ""
  };


  // ------------------------------------------------------------------
  // Filters
  // ------------------------------------------------------------------

  function applyFilters() {

    return allTemplates.filter(
      (t) => {

        if (
          activeFilters.occasion &&
          t.occasion !==
            activeFilters.occasion
        ) {
          return false;
        }


        if (
          activeFilters.search
        ) {

          const q =
            activeFilters.search.toLowerCase();

          const matchesName =
            (t.name || "")
              .toLowerCase()
              .includes(q);

          const matchesOccasion =
            (t.occasion || "")
              .toLowerCase()
              .includes(q);

          const matchesDescription =
            (
              t.shortDescription ||
              ""
            )
              .toLowerCase()
              .includes(q);


          if (
            !matchesName &&
            !matchesOccasion &&
            !matchesDescription
          ) {
            return false;
          }
        }


        return true;
      }
    );
  }


  // ------------------------------------------------------------------
  // Marketplace grid
  // ------------------------------------------------------------------

  function renderMarketplaceGrid() {

    const grid =
      document.getElementById(
        "marketplace-grid"
      );

    if (!grid) {
      return;
    }


    const empty =
      document.getElementById(
        "marketplace-empty"
      );


    const filtered =
      applyFilters();


    grid.innerHTML =
      filtered
        .map((t) =>
          renderTemplateCard(
            t,
            {
              showPreview: true
            }
          )
        )
        .join("");


    document.getElementById("template-count").textContent = filtered.length + (filtered.length === 1 ? " template" : " templates");
    if (empty) {

      empty.style.display =
        filtered.length === 0
          ? "block"
          : "none";
    }
  }


  // ------------------------------------------------------------------
  // Occasion filters
  // ------------------------------------------------------------------

  function renderOccasionFilters() {

    const wrap =
      document.getElementById(
        "occasion-filters"
      );

    if (!wrap) {
      return;
    }


    const occasions = [
      ...new Set(
        allTemplates.map(
          (t) => t.occasion
        )
      )
    ]
      .filter(Boolean)
      .sort();


    wrap.innerHTML =
      `
        <button
          type="button"
          class="filter-chip${
            activeFilters.occasion
              ? ""
              : " active"
          }"
          aria-pressed="${!activeFilters.occasion}" data-occasion=""
        >
          All
        </button>
      ` +

      occasions
        .map(
          (occasion) => `
            <button
              type="button"
              class="filter-chip${
                activeFilters.occasion ===
                occasion
                  ? " active"
                  : ""
              }"
              aria-pressed="${activeFilters.occasion === occasion}" data-occasion="${escapeHtml(
                occasion
              )}"
            >
              ${escapeHtml(
                occasion
              )}
            </button>
          `
        )
        .join("");


    wrap
      .querySelectorAll(
        "[data-occasion]"
      )
      .forEach(
        (chip) => {

          chip.addEventListener(
            "click",
            () => {

              activeFilters.occasion =
                chip.dataset.occasion ||
                null;

              for (const button of wrap.querySelectorAll("[data-occasion]")) {
                button.classList.toggle("active", button === chip);
                button.setAttribute("aria-pressed", String(button === chip));
              }

              renderMarketplaceGrid();

            }
          );

        }
      );
  }


  // ------------------------------------------------------------------
  // Preview modal
  // ------------------------------------------------------------------

  function openPreview(slug, trigger) {

    const modal =
      document.getElementById(
        "template-preview-modal"
      );


    const template =
      allTemplates.find(
        (item) =>
          item.slug === slug
      );


    if (
      !modal ||
      !template
    ) {
      return;
    }


    // --------------------------------------------------------------
    // Preview image
    // --------------------------------------------------------------

    const image =
      modal.querySelector(
        "[data-preview-image]"
      );


    if (image) {
      image.closest(".template-artwork")?.classList.remove("has-artwork");
      const url = templateImageUrl(template);
      image.dataset.templateArtwork = template.slug;
      image.removeAttribute("src");
      image.alt = "";
      if (url) image.src = url;
    }


    // --------------------------------------------------------------
    // Template name
    // --------------------------------------------------------------

    const name =
      modal.querySelector(
        "[data-preview-name]"
      );


    if (name) {

      name.textContent =
        template.name || "";
    }


    // --------------------------------------------------------------
    // Template metadata
    // --------------------------------------------------------------

    const meta =
      modal.querySelector(
        "[data-preview-meta]"
      );


    if (meta) {

      meta.replaceChildren();
      for (const [label, value] of [["Occasion", template.occasion], ["Theme", template.theme], ["Style", template.style], ["Mood", template.mood]]) {
        if (!value) continue;
        const item = document.createElement("span");
        item.textContent = `${label}: ${value}`;
        meta.appendChild(item);
      }
    }


    // --------------------------------------------------------------
    // Template description
    // --------------------------------------------------------------

    const description =
      modal.querySelector(
        "[data-preview-description]"
      );


    if (description) {

      description.textContent =
        template.description ||
        template.shortDescription ||
        "A special interactive experience made with CHERMO.";

      description.style.display =
        "block";
    }


    // --------------------------------------------------------------
    // Price
    // --------------------------------------------------------------

    const price =
      modal.querySelector(
        "[data-preview-price]"
      );


    if (price) {

      price.textContent = template.offerPercent
        ? formatCurrency(template.price * (100-template.offerPercent)/100) + " · " + template.offerPercent + "% off " + formatCurrency(template.price)
        : formatCurrency(template.price || 0);
    }


    // --------------------------------------------------------------
    // Preview Experience button
    // --------------------------------------------------------------

    const previewButton =
      modal.querySelector(
        "[data-preview-experience]"
      );


    if (previewButton) {

      previewButton.dataset.previewExperience =
        template.slug;
    }


    // --------------------------------------------------------------
    // Use Template button
    // --------------------------------------------------------------

    const useButton =
      modal.querySelector(
        "[data-preview-use]"
      );


    if (useButton) {
      useButton.textContent = useLabel(template.slug);

      useButton.dataset.useTemplate =
        template.slug;
    }


    // --------------------------------------------------------------
    // Open modal
    // --------------------------------------------------------------

    previewTrigger = trigger || document.activeElement;
    modal.setAttribute("aria-hidden", "false");
    modal.classList.add("open");
    modal.querySelector("[data-close-preview]")?.focus();
  }


  // ------------------------------------------------------------------
  // Open actual template experience
  // ------------------------------------------------------------------

  function openTemplateExperience(
    slug
  ) {

    const template =
      allTemplates.find(
        (item) =>
          item.slug === slug
      );


    if (!template) {
      return;
    }


    const previewUrl = designPreviewUrl(template);
    if (!previewUrl) {
      alert("This template does not have a valid preview URL yet.");
      return;
    }
    window.open(previewUrl, "_blank", "noopener,noreferrer");
  }


  // ------------------------------------------------------------------
  // Preview modal actions
  // ------------------------------------------------------------------

  function initMarketplacePreviewModal() {

    const modal =
      document.getElementById(
        "template-preview-modal"
      );


    if (!modal) {
      return;
    }


    modal.addEventListener(
      "click",
      (e) => {

        // ------------------------------------------------------------
        // Close modal
        // ------------------------------------------------------------

        if (
          e.target === modal ||
          e.target.closest(
            "[data-close-preview]"
          )
        ) {

          closePreview(modal);

          return;
        }


        // ------------------------------------------------------------
        // Preview actual experience
        // ------------------------------------------------------------

        const previewButton =
          e.target.closest(
            "[data-preview-experience]"
          );


        if (previewButton) {

          const slug =
            previewButton.dataset
              .previewExperience;


          openTemplateExperience(
            slug
          );

          return;
        }


        // ------------------------------------------------------------
        // Use Template
        // ------------------------------------------------------------

        const useBtn =
          e.target.closest(
            "[data-use-template]"
          );


        if (useBtn) {

          handleUseTemplate(
            useBtn.dataset.useTemplate
          );

          return;
        }

      }
    );

    modal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePreview(modal);
        return;
      }

      if (event.key === "Tab") {
        const focusable = Array.from(modal.querySelectorAll("button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])"));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }


  // ------------------------------------------------------------------
  // Marketplace initialization
  // ------------------------------------------------------------------

  async function initMarketplaceGrid() {

    const grid =
      document.getElementById(
        "marketplace-grid"
      );


    if (!grid) {
      return;
    }


    wireCardActions(
      grid
    );


    initMarketplacePreviewModal();
    allTemplates = snapshot;


    // --------------------------------------------------------------
    // Search
    // --------------------------------------------------------------

    const searchInput =
      document.getElementById(
        "marketplace-search"
      );


    if (searchInput) {

      let debounce;
      document.getElementById("clear-filters").addEventListener("click", () => {
        clearTimeout(debounce);
        activeFilters = { occasion: null, search: "" };
        searchInput.value = "";
        renderOccasionFilters();
        renderMarketplaceGrid();
        searchInput.focus();
      });


      searchInput.addEventListener(
        "input",
        () => {

          clearTimeout(
            debounce
          );


          debounce =
            setTimeout(
              () => {

                activeFilters.search =
                  searchInput.value.trim();

                renderMarketplaceGrid();

              },
              200
            );

        }
      );
    }


    // --------------------------------------------------------------
    // Load templates
    // --------------------------------------------------------------

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const { templates } = await apiFetch("/api/templates", { signal: controller.signal });
      if (!Array.isArray(templates) || !templates.length) throw Error("No catalogue returned");
      allTemplates = templates;
      const products = allTemplates.filter(t => t.name && t.slug &&
        (typeof t.price === "number" || (typeof t.price === "string" && t.price.trim())) &&
        Number.isFinite(Number(t.price)) && Number(t.price) >= 0).map(t => ({
        "@type": "Product", name: t.name,
        offers: { "@type": "Offer", priceCurrency: "INR", price: Number(t.price),
          url: "https://www.chermo.in/create-memory?template=" + encodeURIComponent(t.slug) }
      }));
      if (products.length) {
        const schema = document.createElement("script");
        schema.type = "application/ld+json";
        schema.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": products });
        document.head.appendChild(schema);
      }



      renderOccasionFilters();

      renderMarketplaceGrid();
    } catch {
      document.getElementById("template-count").textContent = "Showing saved templates. Confirm current prices at checkout.";
      renderOccasionFilters();
    } finally {
      clearTimeout(timer);
    }
    const slug = new URLSearchParams(location.search).get("preview");
    if (slug && allTemplates.some(t => t.slug === slug)) {
      const trigger = Array.from(grid.querySelectorAll("[data-preview-template]"))
        .find(button => button.dataset.previewTemplate === slug);
      openPreview(slug, trigger || grid.querySelector("a"));
    }
  }


  // ------------------------------------------------------------------
  // Start
  // ------------------------------------------------------------------

  document.addEventListener(
    "DOMContentLoaded",
    () => {

      initFeaturedGrid();

      initMarketplaceGrid();

    }
  );

})();
