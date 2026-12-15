import { Body, Controller, Get, NotFoundException, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';

const LEGAL_STUB_PAGES = [
  {
    slug: 'terms',
    title: 'Умови використання',
    stub: true,
    content: null,
    message: 'Юридична сторінка-заглушка (без тексту угоди)',
  },
  {
    slug: 'privacy',
    title: 'Політика конфіденційності',
    stub: true,
    content: null,
    message: 'Юридична сторінка-заглушка (без тексту політики)',
  },
];

@ApiTags('Settings')
@Controller('settings')
export class SettingsController {
  @Get('public')
  @ApiOperation({ summary: 'Публічна інформація клубу для Landing Page' })
  getPublicSettings() {
    return {
      clubName: 'SENET Cyber Arena Kyiv',
      address: 'м. Київ, вул. Вадима Гетьмана, 1-Б',
      phone: '+380445550199',
      email: 'arena@senet-clone.local',
      workingHours: '24/7 (цілодобово)',
      currency: 'UAH',
      availablePcsCount: 10,
    };
  }

  @Get('legal')
  @ApiOperation({
    summary: 'Юридичні сторінки-заглушки (без текстів політики)',
  })
  @ApiResponse({ status: 200, description: 'Перелік юридичних сторінок-заглушок' })
  getLegalStubs() {
    return {
      stub: true,
      pages: LEGAL_STUB_PAGES,
    };
  }

  @Get('legal/:slug')
  @ApiOperation({ summary: 'Отримати одну юридичну сторінку-заглушку за slug' })
  @ApiParam({ name: 'slug', enum: ['terms', 'privacy'] })
  getLegalStubBySlug(@Param('slug') slug: string) {
    const page = LEGAL_STUB_PAGES.find((p) => p.slug === slug);
    if (!page) {
      throw new NotFoundException(`Юридичну сторінку '${slug}' не знайдено`);
    }
    return page;
  }

  @Get()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Повні системні налаштування клубу (Owner)' })
  getSettings() {
    return {
      clubName: 'SENET Cyber Arena Kyiv',
      address: 'м. Київ, вул. Вадима Гетьмана, 1-Б',
      phone: '+380445550199',
      email: 'arena@senet-clone.local',
      workingHours: '24/7',
      currency: 'UAH',
      language: 'uk',
      lowBalanceThreshold: 20.0,
      autoCancelBookingMinutes: 15,
      allowNegativeBalance: false,
    };
  }

  @Patch()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Оновлення конфігурацій клубу (Owner)' })
  updateSettings(@Body() body: Record<string, any>) {
    return {
      message: 'Налаштування клубу успішно збережено',
      updatedSettings: body,
    };
  }
}
