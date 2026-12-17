export const emailValidation = {
  required: 'Email is required',
  pattern: {
    value: /^\S+@\S+\.\S+$/,
    message: 'Enter a valid email address',
  },
};

export const passwordValidation = {
  required: 'Password is required',
  minLength: {
    value: 8,
    message: 'Password must be at least 8 characters',
  },
  pattern: {
    value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$/,
    message: 'Include uppercase, lowercase, number, and special character',
  },
};

export const positiveAmountValidation = {
  required: 'Amount is required',
  min: {
    value: 0.01,
    message: 'Amount must be greater than 0',
  },
};

export const requiredDateValidation = {
  required: 'Date is required',
};
