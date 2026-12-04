"""Make a stable ZIP from the verified static directory."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
target = root / 'artifacts' / 'tideglass-rc1.zip'
target.parent.mkdir(exist_ok=True)
with ZipFile(target, 'w') as archive:
    for source in sorted(dist.rglob('*')):
        if source.is_file():
            info = ZipInfo(source.relative_to(dist).as_posix(), (2020, 1, 1, 0, 0, 0))
            info.external_attr = 0o100644 << 16
            archive.writestr(info, source.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
print(f'{target.name}: {target.stat().st_size} bytes')
