import re
import unicodedata


def strip_diacritics(value: str) -> str:
  normalized = unicodedata.normalize("NFD", value)
  return "".join(character for character in normalized if unicodedata.category(character) != "Mn")


def normalize_for_matching(value: str) -> str:
  lowered = value.lower()
  without_diacritics = strip_diacritics(lowered)
  return re.sub(r"\s+", " ", without_diacritics).strip()


def normalize_with_offsets(value: str) -> tuple[str, list[int]]:
  """normalize_for_matching, plus the index in `value` of every normalized character.

  Matching runs on normalized text; the offsets let us quote the original text back to the user.
  """
  characters: list[str] = []
  offsets: list[int] = []
  for index, character in enumerate(value):
    if character.isspace():
      if characters and characters[-1] != " ":
        characters.append(" ")
        offsets.append(index)
      continue
    for normalized in strip_diacritics(character.lower()):
      characters.append(normalized)
      offsets.append(index)
  if characters and characters[-1] == " ":
    characters.pop()
    offsets.pop()
  return "".join(characters), offsets


def quote_around(value: str, offsets: list[int], start: int, end: int, before: int = 60, after: int = 160) -> str:
  """The original text around normalized span [start, end), trimmed to whole words.

  Little context before the match and more after it: the quote is shown clamped to two lines, and
  the value itself must stay visible.
  """
  if not offsets:
    return value[: before + after].strip()
  start = max(0, min(start, len(offsets) - 1))
  end = max(start + 1, min(end, len(offsets)))
  original_start = offsets[start]
  original_end = offsets[end - 1] + 1
  window_start = max(0, original_start - before)
  window_end = min(len(value), original_end + after)
  if window_start > 0:
    next_space = value.find(" ", window_start, original_start)
    window_start = next_space + 1 if next_space != -1 else window_start
  if window_end < len(value):
    last_space = value.rfind(" ", original_end, window_end)
    window_end = last_space if last_space != -1 else window_end
  snippet = re.sub(r"[_.…]{4,}", " … ", value[window_start:window_end])
  snippet = re.sub(r"\s+", " ", snippet).strip()
  return f"{'… ' if window_start > 0 else ''}{snippet}{' …' if window_end < len(value) else ''}"


def clean_text_preserve_structure(raw_text: str) -> str:
  text = raw_text.encode("utf-8", errors="replace").decode("utf-8", errors="replace")
  text = unicodedata.normalize("NFC", text)
  text = text.replace("\r\n", "\n").replace("\r", "\n")
  text = text.replace("\ufeff", "").replace("\x0c", "\n")
  text = re.sub(r"(?<=\w)-\s*\n\s*(?=\w)", "", text)

  cleaned_lines: list[str] = []
  blank_count = 0
  for raw_line in text.split("\n"):
    line = re.sub(r"[\t ]+", " ", raw_line).strip()
    if not line:
      blank_count += 1
      if blank_count <= 2:
        cleaned_lines.append("")
      continue
    blank_count = 0
    cleaned_lines.append(line)

  cleaned = "\n".join(cleaned_lines).strip()
  return cleaned


def split_paragraphs(text: str) -> list[str]:
  if not text:
    return []
  parts = re.split(r"\n\s*\n+", text)
  return [part.strip() for part in parts if part.strip()]


def tokenize(text: str) -> list[str]:
  return [token for token in text.split(" ") if token]
