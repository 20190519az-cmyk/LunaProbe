import { Box } from "@radix-ui/themes";

interface LoadingSpinnerProps {
  size?: number;
}

const LoadingSpinner = ({ size = 40 }: LoadingSpinnerProps) => {
  return (
    <Box
      style={{
        width: `${size}px`,
        height: `${size}px`,
        border: `${size / 10}px solid var(--gray-a5)`,
        borderTop: `${size / 10}px solid var(--accent-9)`,
        borderRadius: "50%",
        animation: "spin 0.8s linear infinite",
      }}
    >
      <style>
        {`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}
      </style>
    </Box>
  );
};

export default LoadingSpinner;
