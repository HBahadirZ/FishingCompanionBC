export const tabTransition = {
  initial: { opacity: 0, x: 20 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -20 },
  transition: { duration: 0.22, ease: "easeOut" as const },
};

export const sheetSpring = {
  type: "spring" as const,
  stiffness: 400,
  damping: 40,
};

export const gaugeSpring = {
  type: "spring" as const,
  stiffness: 80,
  damping: 20,
};

export const buttonTap = { scale: 0.96 };
export const buttonTapTransition = { duration: 0.1 };

export const staggerContainer = {
  animate: { transition: { staggerChildren: 0.04 } },
};

export const staggerItem = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};
