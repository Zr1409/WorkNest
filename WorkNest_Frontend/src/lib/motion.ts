export const ease = [0.2, 0.8, 0.2, 1] as const;

export const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease },
  },
};

export const fade = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { duration: 0.26, ease },
  },
};

export const scaleIn = {
  hidden: { opacity: 0, scale: 0.96 },
  show: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.18, ease },
  },
};

export const stagger = (s = 0.06) => ({
  hidden: {},
  show: {
    transition: {
      staggerChildren: s,
      delayChildren: 0.04,
    },
  },
});

export const spring = {
  type: 'spring',
  stiffness: 380,
  damping: 30,
} as const;
