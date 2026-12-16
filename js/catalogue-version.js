// Only fields that appear in the public catalogue. Ignore transient coupon prices.
(function (root) {
  function catalogueVersionInput(templates) {
    return JSON.stringify(templates.filter(t => t.isEnabled === true)
      .map(t => [t.slug,t.name,t.occasion,Number(t.price),t.shortDescription || '',
        t.description || '',t.previewImageUrl || '',t.previewSeed || ''])
      .sort((a,b) => a[0].localeCompare(b[0], 'en')));
  }
  if (typeof module !== 'undefined') module.exports = catalogueVersionInput;
  else root.catalogueVersionInput = catalogueVersionInput;
})(globalThis);
