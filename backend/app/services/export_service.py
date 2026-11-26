"""Export service with streaming CSV generation and formula injection sanitization (FR-020, T036)."""
import csv
import io
from typing import Any, AsyncGenerator, Iterable, List, Optional, Union
from fastapi.responses import StreamingResponse

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def sanitize_formula(val: Any) -> str:
    """Sanitize CSV cells against CSV/formula injection attacks.

    If a string starts with =, +, -, @, \\t, or \\r, it could be interpreted as a
    formula by spreadsheet applications (Excel, Calc, Sheets). Prepending a single
    quote (') neutralizes execution while keeping display clean.
    """
    if val is None:
        return ""
    s = str(val)
    if s and s[0] in FORMULA_PREFIXES:
        return "'" + s
    return s


class ExportService:
    @staticmethod
    def stream_csv(
        headers: List[str],
        row_generator: Union[AsyncGenerator[List[Any], None], Iterable[List[Any]]],
        filename: str = "export.csv",
    ) -> StreamingResponse:
        """Stream CSV lines with leading UTF-8 BOM (\\ufeff) and O(1) memory overhead.

        Leading BOM guarantees Persian text is displayed properly in Microsoft Excel
        without encoding or character scramble issues.
        """
        async def csv_generator():
            # 1. Yield UTF-8 BOM for Microsoft Excel Persian encoding recognition
            yield "\ufeff"

            # 2. Write headers
            buf = io.StringIO()
            writer = csv.writer(buf, lineterminator="\r\n")
            writer.writerow([sanitize_formula(h) for h in headers])
            yield buf.getvalue()
            buf.seek(0)
            buf.truncate(0)

            # 3. Stream rows row-by-row
            if hasattr(row_generator, "__aiter__"):
                async for row in row_generator:
                    writer.writerow([sanitize_formula(cell) for cell in row])
                    yield buf.getvalue()
                    buf.seek(0)
                    buf.truncate(0)
            else:
                for row in row_generator:
                    writer.writerow([sanitize_formula(cell) for cell in row])
                    yield buf.getvalue()
                    buf.seek(0)
                    buf.truncate(0)

        return StreamingResponse(
            csv_generator(),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
