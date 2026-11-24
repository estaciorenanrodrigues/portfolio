import { Box, Typography } from "@mui/material";
import type { ReactNode } from "react";
import Reveal from "./Reveal";

export default function SectionTitle({
  number,
  label,
  title,
}: {
  number: string;
  label: string;
  title: ReactNode;
}) {
  return (
    <Reveal>
      <Typography className="eyebrow chapter-eyebrow" color="primary">
        <span>CAP. {number}</span>
        <Box component="span" className="chapter-line" aria-hidden="true" />
        <span>{label}</span>
      </Typography>
      <Typography variant="h2" sx={{ mt: 2 }}>
        {title}
      </Typography>
    </Reveal>
  );
}
