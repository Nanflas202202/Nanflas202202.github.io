import React from 'react';

// react-uwp 的 Theme 会根据壁纸、浅色主题与 Fluent Design 选项生成五档 Acrylic 材质；
// 这个桥接组件把它们暴露成 CSS 变量，让全站每一块表面都使用库自己生成的亚克力纹理。
const LEVELS = [20, 40, 60, 80];

export class Acrylic extends React.Component {
  render() {
    const { as: Tag = 'div', level = 40, className = '', style, children, ...rest } = this.props;
    const theme = this.context.theme || {};
    const texture = theme['acrylicTexture' + level] || {};
    const generated = texture.style || {};
    return (
      <Tag {...rest} className={'acrylic acrylic--' + level + (className ? ' ' + className : '')} style={{ background: generated.background, backgroundBlendMode: generated.backgroundBlendMode, backdropFilter: generated.backdropFilter, WebkitBackdropFilter: generated.backdropFilter, ...style }}>
        {children}
      </Tag>
    );
  }
}
Acrylic.contextTypes = { theme: () => null };

export class AcrylicThemeBridge extends React.Component {
  render() {
    const theme = this.context.theme || {};
    const variables = {};
    for (const level of LEVELS) {
      const texture = theme['acrylicTexture' + level] || {};
      const generated = texture.style || {};
      variables['--uwp-acrylic-' + level + '-background'] = generated.background || 'rgba(255,255,255,.6)';
      variables['--uwp-acrylic-' + level + '-blend'] = generated.backgroundBlendMode || 'normal';
      variables['--uwp-acrylic-' + level + '-filter'] = generated.backdropFilter || 'none';
    }
    return <div className="acrylic-bridge" style={variables}>{this.props.children}</div>;
  }
}
AcrylicThemeBridge.contextTypes = { theme: () => null };
