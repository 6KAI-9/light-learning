"""Sheet problems, worded for the data team, who never read code (ROADMAP §8.3)."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class Problem:
    tab: str
    column: str
    row_id: str
    message: str
    row_number: int | None = None

    def __str__(self) -> str:
        where = f"{self.tab} tab"
        if self.row_number is not None:
            where += f", row {self.row_number}"
        if self.row_id:
            where += f" ({self.row_id})" if self.row_number is not None else f", {self.row_id}"
        if self.column:
            where += f", column {self.column}"
        return f"{where}: {self.message}"


class BuildFailed(Exception):
    """The sheet can't become a pack. Holds every problem found, so all get fixed in one pass."""

    def __init__(self, problems: list[Problem]) -> None:
        super().__init__(f"{len(problems)} problem(s) in the data sheet")
        self.problems = problems


@dataclass
class Report:
    problems: list[Problem] = field(default_factory=list)

    def fail(self, row, column: str, message: str) -> None:
        self.problems.append(Problem(row.tab, column, row.key, message, row.number))

    def fail_at(self, tab: str, column: str, row_id: str, message: str) -> None:
        self.problems.append(Problem(tab, column, row_id, message))

    def stop_if_failed(self) -> None:
        if self.problems:
            raise BuildFailed(self.problems)
