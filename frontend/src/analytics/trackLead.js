export function trackLead(formName) {
  try {
    window.dataLayer = window.dataLayer || [];
    // Clear inherited purchase and matching data before recording an enquiry.
    window.dataLayer.push({ ecommerce: null, user_data: null });
    window.dataLayer.push({
      event: 'generate_lead',
      form_name: formName,
    });
  } catch {
    // Optional measurement must not interrupt a successfully submitted form.
  }
}
