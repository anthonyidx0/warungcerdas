import { useState } from 'react';
import { THEMES, getTheme, setTheme } from '../../lib/theme.js';
import { Segmented } from './Bits.jsx';

export default function ThemeSwitch() {
  const [theme, setCurrent] = useState(getTheme);

  function pick(id) {
    setTheme(id);
    setCurrent(id);
  }

  return <Segmented items={THEMES} active={theme} onSelect={pick} label="Tema tampilan" />;
}
