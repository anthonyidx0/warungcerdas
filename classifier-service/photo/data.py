from pathlib import Path

GROUPS = ("dataset", "periksa_dulu")  # foto tampak depan; teks_label (label gizi) sengaja tidak dipakai sebagai kelas
BACK_GROUP = "teks_label"
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}


def list_images(root, groups=GROUPS):
    rows = []
    for group in groups:
        for folder in sorted((Path(root) / group).glob("*")):
            if folder.is_dir():
                rows += [(p, folder.name) for p in sorted(folder.iterdir()) if p.suffix.lower() in IMAGE_SUFFIXES]
    return rows
