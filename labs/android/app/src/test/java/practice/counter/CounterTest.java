package practice.counter;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class CounterTest {
    @Test public void firstTapShowsOne() { assertEquals(1, Counter.next(0)); }
    @Test public void tenthTapShowsTen() { assertEquals(10, Counter.next(9)); }
}
