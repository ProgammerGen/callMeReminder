"""Shared utility functions for the application."""
from datetime import datetime, timedelta
from dateutil.relativedelta import relativedelta
from typing import Optional
from app.models import RecurrenceType


def calculate_next_occurrence(
    current_date: datetime,
    recurrence_type: RecurrenceType,
    end_date: Optional[datetime] = None
) -> Optional[datetime]:
    """Calculate the next occurrence based on recurrence type.
    
    Args:
        current_date: The current date/time to calculate from
        recurrence_type: The type of recurrence (daily, weekly, monthly, yearly)
        end_date: Optional end date for the recurrence
        
    Returns:
        The next occurrence datetime, or None if recurrence has ended
        
    Examples:
        >>> from datetime import datetime
        >>> calculate_next_occurrence(
        ...     datetime(2024, 1, 1),
        ...     RecurrenceType.DAILY
        ... )
        datetime.datetime(2024, 1, 2, 0, 0)
    """
    if recurrence_type == RecurrenceType.NONE:
        return None
    
    next_date: Optional[datetime] = None
    
    if recurrence_type == RecurrenceType.DAILY:
        next_date = current_date + timedelta(days=1)
    elif recurrence_type == RecurrenceType.WEEKLY:
        next_date = current_date + timedelta(weeks=1)
    elif recurrence_type == RecurrenceType.MONTHLY:
        next_date = current_date + relativedelta(months=1)
    elif recurrence_type == RecurrenceType.YEARLY:
        next_date = current_date + relativedelta(years=1)
    
    # Check if next occurrence is before or at end date
    if next_date and end_date and next_date > end_date:
        return None
    
    return next_date