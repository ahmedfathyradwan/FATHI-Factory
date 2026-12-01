import { displayStatus } from './display-status';

describe('displayStatus', () => {
  const baseOrder = { status: 'OPEN' as const, inPrinting: false, quantityCans: 18_000 };

  it('irrelevant: يرجع DONE لأي طلب تم تصنيعه حتى لو الرصيد قليل', () => {
    expect(displayStatus({ ...baseOrder, status: 'DONE' }, 0)).toBe('DONE');
  });

  it('يرجع CANCELLED للطلب الملغي', () => {
    expect(displayStatus({ ...baseOrder, status: 'CANCELLED' }, 0)).toBe('CANCELLED');
  });

  it('يرجع READY عندما يغطي الرصيد الكمية المطلوبة', () => {
    expect(displayStatus(baseOrder, 18_000)).toBe('READY');
    expect(displayStatus(baseOrder, 25_000)).toBe('READY');
  });

  it('يرجع READY حتى لو كان الطلب تحت الطباعة عندما يغطي الرصيد الكمية', () => {
    expect(displayStatus({ ...baseOrder, inPrinting: true }, 18_000)).toBe('READY');
  });

  it('يرجع PRINTING عندما يكون تحت الطباعة والرصيد لا يكفي', () => {
    expect(displayStatus({ ...baseOrder, inPrinting: true }, 17_999)).toBe('PRINTING');
  });

  it('يرجع UNAVAILABLE عندما لا يكفي الرصيد وليس تحت الطباعة', () => {
    expect(displayStatus(baseOrder, 0)).toBe('UNAVAILABLE');
    expect(displayStatus(baseOrder, 17_999)).toBe('UNAVAILABLE');
  });

  it('تحول من PRINTING إلى READY تلقائيًا عند وصول الطرد', () => {
    const printing = { ...baseOrder, inPrinting: true };
    expect(displayStatus(printing, 10_000)).toBe('PRINTING');
    expect(displayStatus(printing, 18_000)).toBe('READY');
  });
});
