import Swal from 'sweetalert2';
import toast from 'react-hot-toast';

// SweetAlert2 styled with our Tailwind classes. Used for decisions and important results.
const base = Swal.mixin({
  buttonsStyling: false,
  reverseButtons: true,
  focusCancel: true,
  customClass: {
    popup: '!rounded-xl !font-sans',
    title: '!font-display !text-xl !text-ink',
    htmlContainer: '!text-sm !text-ink/70',
    confirmButton: 'btn btn-primary !mx-1',
    cancelButton: 'btn btn-outline !mx-1',
    denyButton: 'btn btn-danger !mx-1',
    input: '!text-sm',
  },
});

// Returns true when the user confirms. `danger` colours the confirm button red.
export async function confirmDialog({ title, text, confirmText = 'Yes, continue', cancelText = 'Go back', danger = false }) {
  const res = await base.fire({
    title,
    text,
    icon: danger ? 'warning' : 'question',
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    customClass: {
      popup: '!rounded-xl !font-sans',
      title: '!font-display !text-xl !text-ink',
      htmlContainer: '!text-sm !text-ink/70',
      confirmButton: danger ? 'btn !mx-1 !bg-danger !text-white hover:!opacity-90' : 'btn btn-primary !mx-1',
      cancelButton: 'btn btn-outline !mx-1',
    },
  });
  return res.isConfirmed;
}

// Asks for a short text (e.g. a rejection reason). Returns the text, or null if cancelled.
export async function promptText({ title, label, confirmText = 'Submit', minLength = 3, maxLength = 300 }) {
  const res = await base.fire({
    title,
    input: 'text',
    inputLabel: label,
    inputAttributes: { maxlength: String(maxLength) },
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    inputValidator: (v) => (!v || v.trim().length < minLength ? `Please enter at least ${minLength} characters` : undefined),
  });
  return res.isConfirmed ? res.value.trim() : null;
}

// Important success moments (payment done, application sent). Returns true if the extra button was pressed.
export async function successDialog({ title, text, actionText }) {
  const res = await base.fire({
    title,
    text,
    icon: 'success',
    showCancelButton: Boolean(actionText),
    confirmButtonText: actionText || 'OK',
    cancelButtonText: 'Close',
    reverseButtons: false,
    customClass: {
      popup: '!rounded-xl !font-sans',
      title: '!font-display !text-xl !text-ink',
      htmlContainer: '!text-sm !text-ink/70',
      confirmButton: 'btn btn-primary !mx-1',
      cancelButton: 'btn btn-outline !mx-1',
    },
  });
  return res.isConfirmed && Boolean(actionText);
}

export const notifyOk = (msg) => toast.success(msg);
export const notifyError = (msg) => toast.error(msg);
